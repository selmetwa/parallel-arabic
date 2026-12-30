/**
 * Sound for a guided lesson: one AudioContext for playback and one microphone
 * stream, both opened by the Start tap and kept for the whole lesson. Browsers
 * only allow either after a tap, and reopening the mic for every answer would
 * be slow and, on iPhone, change the volume each time.
 */
import { Endpointer, type EndpointerOptions } from './endpointer';

const POLL_MS = 40;
/** Let the speaker's last echo die before the mic opens. */
const SETTLE_MS = 150;

const abortError = () => new DOMException('Stopped', 'AbortError');

export class GuidedAudio {
	private ctx: AudioContext;
	private out: AnalyserNode;
	private mic: AnalyserNode;
	private stream: MediaStream | null = null;
	private micSource: MediaStreamAudioSourceNode | null = null;
	private buffers = new Map<string, Promise<AudioBuffer>>();
	private samples: Float32Array;
	private listening = false;
	private endTurn: (() => void) | null = null;

	/**
	 * Must be created in a tap handler, before anything is awaited.
	 * `onInterrupted`: a call or another app took the sound away.
	 */
	constructor(onInterrupted: () => void) {
		this.ctx = new AudioContext();
		this.out = this.ctx.createAnalyser();
		this.mic = this.ctx.createAnalyser();
		this.out.fftSize = this.mic.fftSize = 1024;
		this.samples = new Float32Array(1024);
		this.out.connect(this.ctx.destination);
		this.ctx.resume().catch(() => {});
		let ran = false;
		this.ctx.onstatechange = () => {
			if (this.ctx.state === 'running') ran = true;
			else if (ran && this.ctx.state !== 'closed') onInterrupted();
		};
	}

	/** Asks for the microphone. Rejects when the learner says no. */
	async openMic(): Promise<void> {
		this.stream?.getTracks().forEach((t) => t.stop());
		this.micSource?.disconnect();
		this.stream = await navigator.mediaDevices.getUserMedia({
			audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
		});
		if (this.ctx.state === 'closed') {
			// The lesson was closed while the permission prompt was up.
			this.stream.getTracks().forEach((t) => t.stop());
			throw abortError();
		}
		this.setMic(false);
		this.micSource = this.ctx.createMediaStreamSource(this.stream);
		this.micSource.connect(this.mic);
	}

	/** After a pause or a phone call. Call from a tap. */
	async resume(): Promise<void> {
		await this.ctx.resume();
	}

	/** 0–1, for the animation: the tutor's voice, or the learner's while listening. */
	level(): number {
		return Math.min(1, this.rms(this.listening ? this.mic : this.out) * 6);
	}

	private rms(node: AnalyserNode): number {
		node.getFloatTimeDomainData(this.samples);
		let sum = 0;
		for (const s of this.samples) sum += s * s;
		return Math.sqrt(sum / this.samples.length);
	}

	private setMic(on: boolean) {
		this.listening = on;
		this.stream?.getAudioTracks().forEach((t) => (t.enabled = on));
	}

	/** Fetches and decodes a clip once; later calls reuse it. */
	load(url: string): Promise<AudioBuffer> {
		let buffer = this.buffers.get(url);
		if (!buffer) {
			buffer = fetch(url)
				.then((r) => {
					if (!r.ok) throw new Error(`${url}: ${r.status}`);
					return r.arrayBuffer();
				})
				.then((data) => this.ctx.decodeAudioData(data));
			// A failed download can be tried again.
			buffer.catch(() => this.buffers.delete(url));
			this.buffers.set(url, buffer);
		}
		return buffer;
	}

	async playUrl(url: string, signal: AbortSignal): Promise<void> {
		await this.playBuffer(await this.load(url), signal);
	}

	async playData(data: ArrayBuffer, signal: AbortSignal): Promise<void> {
		await this.playBuffer(await this.ctx.decodeAudioData(data), signal);
	}

	private playBuffer(buffer: AudioBuffer, signal: AbortSignal): Promise<void> {
		return new Promise((resolve, reject) => {
			if (signal.aborted) return reject(abortError());
			const source = this.ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(this.out);
			const stop = () => {
				source.onended = null;
				source.stop();
				reject(abortError());
			};
			signal.addEventListener('abort', stop, { once: true });
			source.onended = () => {
				signal.removeEventListener('abort', stop);
				resolve();
			};
			source.start();
		});
	}

	/** "Your turn": two short rising notes. */
	async chime(signal: AbortSignal): Promise<void> {
		const t = this.ctx.currentTime;
		[660, 880].forEach((freq, i) => {
			const osc = this.ctx.createOscillator();
			const gain = this.ctx.createGain();
			const at = t + i * 0.1;
			osc.frequency.value = freq;
			gain.gain.setValueAtTime(0, at);
			gain.gain.linearRampToValueAtTime(0.12, at + 0.015);
			gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
			osc.connect(gain).connect(this.out);
			osc.start(at);
			osc.stop(at + 0.15);
		});
		await this.sleep(260, signal);
	}

	sleep(ms: number, signal: AbortSignal): Promise<void> {
		return new Promise((resolve, reject) => {
			if (signal.aborted) return reject(abortError());
			const stop = () => {
				clearTimeout(timer);
				reject(abortError());
			};
			const timer = setTimeout(() => {
				signal.removeEventListener('abort', stop);
				resolve();
			}, ms);
			signal.addEventListener('abort', stop, { once: true });
		});
	}

	/** Ends the learner's turn now (they tapped "done"). */
	finishTurn() {
		this.endTurn?.();
	}

	/** Records until the learner stops talking. Null when they never started. */
	async listen(opts: EndpointerOptions, signal: AbortSignal): Promise<Blob | null> {
		// iOS ends the stream after a phone call or when another app takes the mic.
		if (!this.stream?.getAudioTracks().some((t) => t.readyState === 'live')) await this.openMic();
		await this.sleep(SETTLE_MS, signal);
		this.setMic(true);

		const recorder = new MediaRecorder(this.stream!);
		const chunks: Blob[] = [];
		recorder.ondataavailable = (e) => {
			if (e.data.size) chunks.push(e.data);
		};
		const ear = new Endpointer(opts);
		recorder.start();
		try {
			const spoke = await new Promise<boolean>((resolve, reject) => {
				const settle = (result: boolean | null) => {
					clearInterval(poll);
					signal.removeEventListener('abort', stop);
					this.endTurn = null;
					if (result === null) reject(abortError());
					else resolve(result);
				};
				const stop = () => settle(null);
				const poll = setInterval(() => {
					const state = ear.push(this.rms(this.mic), performance.now());
					if (state === 'done' || state === 'silent') settle(state === 'done');
				}, POLL_MS);
				signal.addEventListener('abort', stop, { once: true });
				// A tap means "I said it", even if the detector heard nothing.
				this.endTurn = () => settle(true);
				if (signal.aborted) stop();
			});
			if (!spoke) return null;
			await new Promise<void>((resolve) => {
				recorder.onstop = () => resolve();
				recorder.stop();
			});
			return new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
		} finally {
			if (recorder.state !== 'inactive') recorder.stop();
			this.setMic(false);
		}
	}

	close() {
		this.stream?.getTracks().forEach((t) => t.stop());
		this.stream = null;
		if (this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
	}
}
