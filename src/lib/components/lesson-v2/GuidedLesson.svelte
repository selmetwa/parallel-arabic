<script lang="ts">
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type { Dialect } from '$lib/types/index';
	import commonLines from '$lib/data/guided/common.json';
	import ConversationLines from './ConversationLines.svelte';
	import { GuidedAudio } from '$lib/guided/audio';
	import { clipUrl } from '$lib/guided/clips';
	import { listenOnly, TURN, TURN_MS } from '$lib/guided/onboarding';
	import {
		EMPTY_VIEW,
		roleplayOpener,
		type ChatLine,
		GuidedRunner,
		HearingError,
		lessonPhrases,
		type ChatTurn,
		type CommonLines,
		type GuidedIO,
		type GuidedView,
		type TutorReply
	} from '$lib/guided/runner';
	import type { GuidedStep, Roleplay } from '$lib/guided/types';
	import { checkMediaRecorderSupport, describeRecordingError, micErrorReason } from '$lib/utils/pronunciation';
	import { trackEvent } from '$lib/analytics';

	/**
	 * A speaking lesson led by the tutor's voice. One tap starts it; after that it
	 * talks, listens and moves on by itself. The buttons are a backup for the
	 * voice commands ("repeat", "skip").
	 */
	interface Props {
		steps: GuidedStep[];
		/** The section being played. The parent owns it, so its Back button and resume work. */
		current: number;
		topicId: string;
		dialect: Dialect;
		level: string;
		showTransliteration: boolean;
		showTashkeel: boolean;
		onStep: (index: number) => void;
		onDone: () => void;
		/** Wrong answers before the tutor moves on; the runner's own limit when left out. */
		maxTries?: number;
		/** The role-play so far, each time a line is added. */
		onLines?: (lines: ChatLine[]) => void;
		/** Replaces the start screen. `start` must be called from a tap; `listen` plays it without the microphone. */
		intro?: Snippet<[{ start: (o?: { listen: boolean }) => void; starting: boolean; error: string }]>;
	}

	let { steps: lessonSteps, current, topicId, dialect, level, showTransliteration, showTashkeel, onStep, onDone, maxTries, onLines, intro }: Props = $props();

	let listening = $state(false);
	let steps = $derived(listening ? lessonSteps.map(listenOnly) : lessonSteps);
	let started = $state(false);
	let starting = $state(false);
	let paused = $state(false);
	let startError = $state('');
	let view = $state<GuidedView>({ ...EMPTY_VIEW });
	let orb = $state<HTMLButtonElement | null>(null);
	let transcript = $state<HTMLElement | null>(null);

	let roleplay = $derived(steps[current]?.roleplay);
	let phase = $derived<keyof typeof STATUS>(paused ? 'paused' : view.phase);
	const STATUS = {
		speaking: 'Listen',
		listening: 'Your turn. Speak now',
		thinking: 'One moment',
		waiting: 'Tap when you’re ready to speak',
		paused: 'Paused. Tap to go on'
	};

	let audio: GuidedAudio | null = null;
	let controller: AbortController | null = null;
	let tapped: (() => void) | null = null;
	let wakeLock: Awaited<ReturnType<typeof navigator.wakeLock.request>> | null = null;
	/** The section the runner is on; differs from `current` when the parent moved. */
	let playing = -1;

	const dialectLines = import.meta.glob<Partial<CommonLines>>('../../data/guided/common.*.json', { eager: true, import: 'default' });
	const common = { ...commonLines, ...dialectLines[`../../data/guided/common.${untrack(() => dialect)}.json`] } as CommonLines;
	const phrases = untrack(() => lessonPhrases(steps));

	/** Downloads a section's clips ahead of time, so there are no gaps while it plays. */
	function preload(step: GuidedStep | undefined) {
		if (!step || !audio) return;
		const segs = step.beats.flatMap((b) => [
			...b.say,
			...(b.ask ? [b.ask.normal, b.ask.slow, ...b.ask.words, ...b.ask.help] : [])
		]);
		for (const seg of segs) if (seg.clip !== 'chime' && seg !== TURN) audio.load(clipUrl(seg.clip)).catch(() => {});
	}

	const io: GuidedIO = {
		async play(seg, signal) {
			if (seg.clip === 'chime') return audio!.chime(signal);
			if (seg === TURN) {
				await audio!.chime(signal);
				view.phase = 'listening';
				return audio!.sleep(TURN_MS, signal);
			}
			await audio!.playUrl(clipUrl(seg.clip), signal);
			await audio!.sleep(150, signal);
		},
		async speak(arabic, signal) {
			const res = await fetch('/api/text-to-speech', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ text: arabic, dialect, role: `partner-${roleplay?.partnerGender ?? 'f'}` }),
				signal
			});
			// No audio (e.g. the free limit): the line is on screen, so leave time to read it.
			if (!res.ok) return audio!.sleep(3000, signal);
			await audio!.playData(await res.arrayBuffer(), signal);
		},
		async listen(signal) {
			await audio!.chime(signal);
			// People pause to think mid-sentence when nobody gave them the line.
			const inRoleplay = !!roleplay && runner.beatIndex >= steps[current].beats.length;
			return audio!.listen(inRoleplay ? { silenceMs: 1500, waitMs: 10000, maxMs: 20000 } : {}, signal);
		},
		async transcribe(blob, lang, signal) {
			const form = new FormData();
			form.append('audio', blob, 'recording');
			form.append('dialect', lang === 'en' ? 'en' : dialect);
			if (lang === 'ar') form.append('phrases', JSON.stringify(phrases));
			let res: Response;
			try {
				res = await fetch('/api/speech-to-text', { method: 'POST', body: form, signal });
			} catch (e) {
				if (signal.aborted) throw e;
				throw new HearingError('No connection. Check your internet and try again.');
			}
			const data = await res.json().catch(() => ({}));
			if (res.ok) return data.text ?? '';
			// The endpoint answers with an error when it heard no words, or the recording was tiny.
			if (/no speech|too small/i.test(data.error ?? '')) return '';
			throw new HearingError(
				res.status === 429 || res.status === 403
					? (data.message ?? data.error ?? 'You’ve reached the speaking limit for now.')
					: 'We couldn’t check that. Please try again.'
			);
		},
		async converse(rp, history, signal) {
			return converse(rp, history, signal);
		},
		waitForTap(signal) {
			return new Promise((resolve, reject) => {
				const stop = () => {
					tapped = null;
					reject(new DOMException('Stopped', 'AbortError'));
				};
				signal.addEventListener('abort', stop, { once: true });
				tapped = () => {
					signal.removeEventListener('abort', stop);
					tapped = null;
					resolve();
				};
			});
		}
	};

	async function converse(rp: Roleplay, history: ChatTurn[], signal: AbortSignal): Promise<TutorReply> {
		const opener = roleplayOpener(rp, dialect);
		const last = history[history.length - 1];
		const res = await fetch('/api/tutor-chat', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				message: last?.content ?? opener,
				dialect,
				conversation: last ? [{ role: 'user', content: opener }, ...history.slice(0, -1)] : [],
				proficiencyLevel: level,
				missions: rp.missions.map((m) => m.text),
				isSetup: !last
			}),
			signal
		});
		if (!res.ok) throw new Error(`tutor-chat ${res.status}`);
		const data = await res.json();
		return { ...data, missionsDone: Array.isArray(data.missionsDone) ? data.missionsDone : [] };
	}

	const runner = new GuidedRunner(io, common, untrack(() => dialect), {
		onView: (patch) => {
			Object.assign(view, patch);
			if (patch.lines?.length) onLines?.(patch.lines);
		},
		onAttempt: (a) => trackEvent('guided_attempt', { topic_id: topicId, dialect, ...a }),
		onCommand: (command) => trackEvent('guided_command', { topic_id: topicId, dialect, command, by: 'voice' })
	}, phrases, untrack(() => maxTries));

	/** Plays from a beat of the current section to the end of the lesson. */
	async function play(from: number) {
		controller?.abort();
		const run = (controller = new AbortController());
		paused = false;
		view.error = '';
		let beat = from;
		try {
			for (;;) {
				playing = current;
				preload(steps[playing]);
				preload(steps[playing + 1]);
				await runner.run(steps[playing], beat, run.signal);
				if (playing >= steps.length - 1) return onDone();
				beat = 0;
				playing++;
				onStep(playing);
			}
		} catch (e) {
			if (run.signal.aborted) return;
			console.error('[guided]', e);
			// The mic is opened again if it was lost, so it can also fail part-way through.
			if (e instanceof DOMException && e.name.startsWith('Not')) trackEvent('speaking_mic_error', { kind: 'mid_lesson', topic_id: topicId, dialect, ...micErrorReason(e) });
			paused = true;
			view.error = 'Something went wrong. Check your connection, then tap to go on.';
		}
	}

	async function start({ listen } = { listen: false }) {
		if (starting) return;
		startError = '';
		listening = listen;
		if (!listen && !checkMediaRecorderSupport()) {
			startError = 'This browser can’t record audio.';
			trackEvent('speaking_mic_error', { kind: 'unsupported', topic_id: topicId, dialect });
			return;
		}
		starting = true;
		// Before any await: browsers only allow sound from inside the tap.
		const opened = new GuidedAudio(pause);
		audio = opened;
		try {
			if (!listen) await opened.openMic();
			if (audio !== opened) return;
			for (const seg of Object.values(common).flat()) opened.load(clipUrl(seg.clip)).catch(() => {});
			started = true;
			trackEvent('guided_started', { topic_id: topicId, dialect, section: current });
			keepAwake();
			play(0);
		} catch (e) {
			opened.close();
			if (audio !== opened) return;
			audio = null;
			startError = describeRecordingError(e);
			trackEvent('speaking_mic_error', { kind: 'mic', topic_id: topicId, dialect, ...micErrorReason(e) });
		} finally {
			starting = false;
		}
	}

	function pause() {
		if (!started || paused) return;
		controller?.abort();
		paused = true;
	}

	async function resume() {
		await audio?.resume();
		keepAwake();
		play(playing === current ? runner.beatIndex : 0);
	}

	function repeat() {
		trackEvent('guided_command', { topic_id: topicId, dialect, command: 'repeat', by: 'button' });
		resume();
	}

	async function skip() {
		trackEvent('guided_command', { topic_id: topicId, dialect, command: 'skip', by: 'button' });
		const next = runner.nextIndex();
		await audio?.resume();
		// Past the last beat of the role-play section is the role-play itself; skipping that ends the lesson.
		if (roleplay && next > steps[current].beats.length) {
			controller?.abort();
			onDone();
		} else play(next);
	}

	function tapOrb() {
		if (paused) resume();
		else if (view.phase === 'listening') audio?.finishTurn();
		else if (view.phase === 'waiting') tapped?.();
	}

	/** Hands-free means nobody touches the screen, so stop the phone locking. */
	async function keepAwake() {
		try {
			if (!wakeLock || wakeLock.released) wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
		} catch {
			// Not supported, or low battery: the lesson still works.
		}
	}

	// The parent's Back button moved to another section.
	$effect(() => {
		if (started && !paused && current !== playing) untrack(() => play(0));
	});

	// The newest line of the role-play stays in sight.
	$effect(() => {
		if (view.lines.length && transcript) transcript.scrollTop = transcript.scrollHeight;
	});

	// The circle follows whoever is talking.
	$effect(() => {
		if (!started || !orb || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const el = orb;
		let frame = 0;
		const draw = () => {
			el.style.setProperty('--level', (audio?.level() ?? 0).toFixed(3));
			frame = requestAnimationFrame(draw);
		};
		draw();
		return () => cancelAnimationFrame(frame);
	});

	onDestroy(() => {
		controller?.abort();
		audio?.close();
		audio = null;
		wakeLock?.release().catch(() => {});
	});
</script>

<svelte:document onvisibilitychange={() => document.hidden && pause()} />

{#if !started && intro}
	{@render intro({ start, starting, error: startError })}
{:else if !started}
	<div class="intro">
		<h2 class="head">{steps[current].title}</h2>
		<p class="lead">Your tutor will talk you through this lesson. Listen, and answer out loud when you hear the sound.</p>
		<p class="lead small">Headphones help. You can say “repeat”, “slower” or “skip” at any time.</p>
		<button class="primary" onclick={() => start()} disabled={starting}>{starting ? 'Starting…' : 'Start talking'}</button>
		{#if startError}<p class="error" role="alert">{startError}</p>{/if}
	</div>
{:else}
	<div class="guided">
		<p class="section">{steps[current].title}</p>

		<div class="stage">
			{#if view.letter}
				<div class="letter-card">
					<p class="glyph" dir="rtl">{view.letter.glyph}</p>
					<ul class="forms" dir="rtl">
						{#each view.letter.forms as form (form.label)}
							<li><span class="form">{form.glyph}</span><span class="form-label" dir="ltr">{form.label}</span></li>
						{/each}
					</ul>
				</div>
			{:else if roleplay && view.lines.length}
				<div class="transcript" bind:this={transcript}>
					<ConversationLines lines={view.lines} partner={roleplay.partner} {showTashkeel} {showTransliteration} />
				</div>
			{:else if view.phrase}
				<div class="phrase">
					{#if view.who}<span class="who">{view.who}</span>{/if}
					{#if view.hidden !== 'arabic'}
						<p class="ar" dir="rtl">{(showTashkeel && view.phrase.arabicTashkeel) || view.phrase.arabic}</p>
						{#if showTransliteration && view.hidden !== 'all but arabic'}<p class="tr">{view.phrase.transliteration}</p>{/if}
					{/if}
					{#if view.hidden !== 'english' && view.hidden !== 'all but arabic'}
						<p class="en" class:cue={view.hidden === 'arabic'}>{view.phrase.english}</p>
					{/if}
				</div>
			{/if}
			{#if view.note}
				<p class="note"><span class="letter" dir="rtl">{view.note.letter}</span>{view.note.text}</p>
			{/if}
			{#if roleplay && view.missionsDone.length + (runner.beatIndex >= steps[current].beats.length ? 1 : 0) > 0}
				<ul class="goals" aria-label="Your goals">
					{#each roleplay.missions as m, i (i)}
						<li class:done={view.missionsDone.includes(i)}>
							<span aria-hidden="true">{view.missionsDone.includes(i) ? '✓' : i + 1}</span>
							{m.text}{#if view.missionsDone.includes(i)}<span class="sr-only"> (done)</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<button bind:this={orb} class="orb {phase}" onclick={tapOrb} aria-label={STATUS[phase]}>
			<span class="halo" aria-hidden="true"></span>
			<span class="core" aria-hidden="true"></span>
		</button>
		<p class="status" role="status">{STATUS[phase]}</p>

		<div class="words">
			{#if view.error}
				<p class="error" role="alert">{view.error}</p>
			{:else if view.heard}
				<p class="heard">We heard: <bdi>{view.heard}</bdi></p>
			{:else if view.phase === 'speaking' && view.captionLang === 'en'}
				<p class="caption">{view.caption}</p>
			{/if}
		</div>

		<div class="controls">
			<button onclick={repeat}>Repeat</button>
			<button onclick={paused ? resume : pause}>{paused ? 'Resume' : 'Pause'}</button>
			<button onclick={skip}>Skip</button>
		</div>
	</div>
{/if}

<style>
	/* --accent/--deep and --go/--go-deep come from LessonPlayerV2. */
	.intro,
	.guided {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 1rem;
	}
	.intro {
		padding-block: 2rem;
	}
	.head {
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--text1);
	}
	.lead {
		max-width: 34ch;
		color: var(--text1);
		line-height: 1.5;
	}
	.small {
		font-size: 0.9rem;
		color: var(--text2);
	}
	.section {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		width: 100%;
		/* Fixed room for the phrase, so the circle doesn't jump between lines. */
		min-height: 13rem;
	}
	.phrase {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
	}
	.transcript {
		width: 100%;
		max-height: 42dvh;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.who {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, var(--accent) 16%, var(--tile3));
		border-radius: 100px;
		padding: 0.2rem 0.7rem;
	}
	.ar {
		font-size: 2.1rem;
		line-height: 1.5;
		color: var(--text1);
	}
	.tr {
		color: var(--text2);
	}
	.en {
		font-size: 0.95rem;
		color: var(--text2);
	}
	.en.cue {
		font-size: 1.35rem;
		font-weight: 600;
		color: var(--text1);
	}
	.letter-card {
		display: grid;
		justify-items: center;
		gap: 0.6rem;
	}
	.glyph {
		font-size: 5rem;
		line-height: 1.4;
		color: var(--text1);
	}
	.forms {
		display: flex;
		gap: 0.6rem;
		list-style: none;
		padding: 0;
	}
	.forms li {
		display: grid;
		justify-items: center;
		min-width: 4.5rem;
		padding: 0.4rem 0.6rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
	}
	.form {
		font-size: 1.7rem;
		line-height: 1.5;
		color: var(--text1);
	}
	.form-label {
		font-size: 0.78rem;
		color: var(--text2);
	}
	.note {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		max-width: 26rem;
		padding: 0.7rem 1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
		color: var(--text1);
		font-size: 0.92rem;
		text-align: start;
	}
	.letter {
		font-size: 1.9rem;
		line-height: 1.4;
	}
	.goals {
		display: grid;
		gap: 0.35rem;
		list-style: none;
		padding: 0;
		font-size: 0.9rem;
		color: var(--text1);
		text-align: start;
	}
	.goals li.done {
		color: var(--text2);
	}
	.goals li > span:first-child {
		display: inline-block;
		width: 1.4rem;
		font-weight: 700;
	}
	.orb {
		--level: 0;
		position: relative;
		display: grid;
		place-items: center;
		width: 8.5rem;
		height: 8.5rem;
		border-radius: 50%;
		background: none;
		cursor: pointer;
	}
	.halo,
	.core {
		grid-area: 1 / 1;
		border-radius: 50%;
		background: var(--accent);
		transition: background 0.25s ease;
	}
	.halo {
		width: 5.5rem;
		height: 5.5rem;
		opacity: 0.22;
		transform: scale(calc(1.1 + var(--level) * 0.45));
	}
	.core {
		width: 5.5rem;
		height: 5.5rem;
		transform: scale(calc(0.92 + var(--level) * 0.12));
	}
	.orb.listening .halo,
	.orb.listening .core {
		background: var(--go);
	}
	.orb.thinking .core {
		animation: breathe 1.1s ease-in-out infinite;
	}
	.orb.waiting .core,
	.orb.paused .core {
		background: var(--tile6);
	}
	@keyframes breathe {
		50% {
			transform: scale(0.8);
		}
	}
	.status {
		font-weight: 600;
		color: var(--text1);
	}
	.words {
		min-height: 3.2rem;
		max-width: 38ch;
		line-height: 1.45;
	}
	.caption,
	.heard {
		color: var(--text2);
	}
	.error {
		color: #ef4444;
	}
	.controls {
		display: flex;
		gap: 0.6rem;
	}
	.controls button {
		min-height: 2.75rem;
		padding: 0.5rem 1.1rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text1);
		cursor: pointer;
	}
	.primary {
		padding: 0.95rem 2rem;
		border-radius: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go);
		box-shadow: 0 4px 0 var(--go-deep);
		cursor: pointer;
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: none;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.orb.thinking .core {
			animation: none;
			opacity: 0.6;
		}
	}
</style>
