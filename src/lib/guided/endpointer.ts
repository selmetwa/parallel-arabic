/**
 * Decides, from the microphone's volume, when the learner has started talking
 * and when they have finished. The room's background level is measured as it
 * goes, so a fan or a café raises the bar instead of counting as speech.
 */
export interface EndpointerOptions {
	/** Quiet for this long after speech = finished. */
	silenceMs?: number;
	/** Nothing said for this long = silent. */
	waitMs?: number;
	/** Longest answer; background noise can't keep the mic open forever. */
	maxMs?: number;
}

export type EndpointerState = 'waiting' | 'speaking' | 'done' | 'silent';

const MIN_THRESHOLD = 0.012;
const MAX_THRESHOLD = 0.05;
/** Volume must hold for this long to be speech, not a click or a bump. */
const ONSET_MS = 120;

export class Endpointer {
	state: EndpointerState = 'waiting';
	private floor = 0.004;
	private start: number | null = null;
	private last = 0;
	private loudMs = 0;
	private quietMs = 0;
	private spokeAt = 0;
	private opts: Required<EndpointerOptions>;

	constructor(opts: EndpointerOptions = {}) {
		this.opts = { silenceMs: 1000, waitMs: 7000, maxMs: 10000, ...opts };
	}

	private get threshold() {
		return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, this.floor * 3));
	}

	/** Feed one volume reading (RMS, 0–1) taken at `now` ms. */
	push(rms: number, now: number): EndpointerState {
		if (this.state === 'done' || this.state === 'silent') return this.state;
		if (this.start === null) {
			this.start = now;
			this.last = now;
		}
		const dt = now - this.last;
		this.last = now;

		if (this.state === 'waiting') {
			if (rms > this.threshold) {
				this.loudMs += dt;
				if (this.loudMs >= ONSET_MS) {
					this.state = 'speaking';
					this.spokeAt = now;
				}
			} else {
				this.loudMs = 0;
				this.floor += (rms - this.floor) * 0.1;
			}
			if (this.state === 'waiting' && now - this.start >= this.opts.waitMs) this.state = 'silent';
			return this.state;
		}

		// Ending uses a slightly lower bar than starting, so a soft last syllable isn't cut.
		this.quietMs = rms < this.threshold * 0.7 ? this.quietMs + dt : 0;
		if (this.quietMs >= this.opts.silenceMs || now - this.spokeAt >= this.opts.maxMs) this.state = 'done';
		return this.state;
	}
}
