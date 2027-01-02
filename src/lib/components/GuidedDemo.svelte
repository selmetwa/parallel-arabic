<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import { GuidedAudio } from '$lib/guided/audio';
	import { clipUrl } from '$lib/guided/clips';
	import { COMING_SOON, GUIDED_DEMOS, type DemoPhrase } from '$lib/guided/demos';

	/** A listen-along taste of a guided lesson. It never opens the microphone. */
	interface Props {
		/** Which page it's on, for analytics. */
		source: string;
	}
	let { source }: Props = $props();

	/** Time to say the phrase before the tutor goes on. */
	const TURN_MS = 2600;

	const STATUS = {
		idle: 'Press play, and answer out loud',
		speaking: 'Listen',
		turn: 'Your turn. Say it out loud',
		paused: 'Paused',
		done: 'That’s how every lesson works',
		error: 'The sound didn’t load. Try again'
	};

	let index = $state(0);
	let phase = $state<keyof typeof STATUS>('idle');
	let line = $state(0);
	let phrase = $state<DemoPhrase | null>(null);
	let orb = $state<HTMLElement | null>(null);

	let demo = $derived(GUIDED_DEMOS[index]);
	let running = $derived(phase === 'speaking' || phase === 'turn');
	/** Before it plays, the card shows what the demo teaches. */
	let shown = $derived(phase === 'idle' ? demo.lines[3].phrases[0] : phrase);

	let audio: GuidedAudio | null = null;
	let controller: AbortController | null = null;

	async function play(from: number) {
		controller?.abort();
		const run = (controller = new AbortController());
		const { signal } = run;
		const { lines, dialect } = demo;
		// Before any await: browsers only allow sound from inside the tap.
		const out = (audio ??= new GuidedAudio(pause));
		line = from;
		phrase = null;
		phase = 'speaking';
		try {
			await out.resume();
			for (const l of lines) for (const c of [l, ...l.phrases]) out.load(clipUrl(c.clip)).catch(() => {});

			for (let i = from; i < lines.length; i++) {
				const l = lines[i];
				line = i;
				phrase = null;
				phase = 'speaking';
				await out.playUrl(clipUrl(l.clip), signal);
				await out.sleep(150, signal);
				if (!l.recall) await say(out, l.phrases, signal);
				if (l.then) await out.chime(signal);
				if (l.then === 'turn') {
					phase = 'turn';
					await out.sleep(TURN_MS, signal);
					phase = 'speaking';
				}
				if (l.recall) await say(out, l.phrases, signal);
				await out.sleep(350, signal);
			}
			phase = 'done';
			trackEvent('guided_demo_finished', { source, dialect });
		} catch (e) {
			if (signal.aborted) return;
			console.error('[guided demo]', e);
			phase = 'error';
		}
	}

	async function say(out: GuidedAudio, phrases: DemoPhrase[], signal: AbortSignal) {
		for (const p of phrases) {
			phrase = p;
			await out.playUrl(clipUrl(p.clip), signal);
			await out.sleep(250, signal);
		}
	}

	function pause() {
		if (!running) return;
		controller?.abort();
		phase = 'paused';
	}

	function toggle() {
		if (running) return pause();
		if (phase === 'idle') trackEvent('guided_demo_played', { source, dialect: demo.dialect });
		play(phase === 'done' ? 0 : line);
	}

	function pick(i: number) {
		if (i === index) return;
		controller?.abort();
		index = i;
		line = 0;
		phrase = null;
		phase = 'idle';
	}

	// The circle follows the voice.
	$effect(() => {
		if (!running || !orb || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const el = orb;
		let frame = requestAnimationFrame(function draw() {
			el.style.setProperty('--level', (audio?.level() ?? 0).toFixed(3));
			frame = requestAnimationFrame(draw);
		});
		return () => {
			cancelAnimationFrame(frame);
			el.style.setProperty('--level', '0');
		};
	});

	onDestroy(() => {
		controller?.abort();
		audio?.close();
	});
</script>

<div class="card">
	<div class="tabs" role="group" aria-label="Demo dialect">
		{#each GUIDED_DEMOS as d, i (d.dialect)}
			<button type="button" class="tab" aria-pressed={i === index} onclick={() => pick(i)}>{d.label}</button>
		{/each}
	</div>

	<div class="stage">
		<button
			type="button"
			class="orb"
			class:turn={phase === 'turn'}
			bind:this={orb}
			onclick={toggle}
			aria-label={running ? 'Pause the demo' : `Play the ${demo.label} demo`}
		>
			<span class="halo"></span>
			<span class="core">
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					{#if running}
						<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
					{:else}
						<path d="M8 5.2v13.6L19 12z" />
					{/if}
				</svg>
			</span>
		</button>
		<p class="status">{STATUS[phase]}</p>

		<div class="phrase">
			{#if shown}
				<p class="ar" lang="ar" dir="rtl">{shown.arabic}</p>
				<p class="tr">{shown.transliteration}</p>
				<p class="en">{shown.english}</p>
			{/if}
		</div>
		<p class="caption">
			{#if phase === 'idle' || phase === 'done'}
				A taste of the first {demo.label} lesson. Under a minute, no microphone needed.
			{:else}
				{demo.lines[line].text}
			{/if}
		</p>
	</div>

	<div class="soon">
		<p class="soon-label">Coming soon</p>
		<ul>
			{#each COMING_SOON as d (d.href)}
				<li><a href={resolve(d.href)}>{d.label}</a></li>
			{/each}
		</ul>
	</div>
</div>

<style>
	.card {
		--voice: var(--brand);
		--go: #1f9d63;
		border-radius: 1.5rem;
		border: 1px solid var(--tile5);
		background: var(--tile3);
		padding: 1.25rem;
		box-shadow: 0 30px 60px -30px hsl(200 40% 10% / 0.45);
	}
	:global([color-scheme='dark']) .card,
	:global([color-scheme='dim']) .card {
		--voice: hsl(200 60% 45%);
	}
	.tabs {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.375rem;
	}
	.tab {
		min-height: 2.75rem;
		border-radius: 999px;
		border: 1px solid var(--tile6);
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
	}
	.tab[aria-pressed='true'] {
		border-color: var(--text1);
		background: var(--text1);
		color: var(--tile1);
	}
	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-block: 1.25rem;
		text-align: center;
	}
	.orb {
		--level: 0;
		display: grid;
		place-items: center;
		width: 8.5rem;
		height: 8.5rem;
		border-radius: 50%;
		cursor: pointer;
	}
	.halo,
	.core {
		grid-area: 1 / 1;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		background: var(--voice);
		transition: background 0.25s ease;
	}
	.halo {
		opacity: 0.22;
		transform: scale(calc(1.1 + var(--level) * 0.45));
	}
	.core {
		display: grid;
		place-items: center;
		color: #fff;
		transform: scale(calc(0.92 + var(--level) * 0.12));
	}
	.core svg {
		width: 2.25rem;
		height: 2.25rem;
	}
	.orb.turn .halo,
	.orb.turn .core {
		background: var(--go);
	}
	.status {
		font-weight: 600;
		color: var(--text1);
	}
	/* Fixed heights, so the card doesn't jump while it plays. */
	.phrase {
		min-height: 7rem;
		margin-top: 0.75rem;
	}
	.ar {
		font-size: 2.25rem;
		line-height: 1.5;
		color: var(--text1);
	}
	.tr {
		font-weight: 600;
		color: var(--text1);
	}
	.en,
	.caption {
		color: var(--text2);
	}
	.caption {
		min-height: 6rem;
		max-width: 38ch;
		line-height: 1.5;
		text-wrap: pretty;
	}
	.soon {
		border-top: 1px solid var(--tile5);
		padding-top: 1rem;
	}
	.soon-label {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
	}
	.soon ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.6rem;
	}
	.soon a {
		display: block;
		border-radius: 999px;
		border: 1px dashed var(--tile6);
		padding: 0.35rem 0.8rem;
		font-size: 0.875rem;
		color: var(--text2);
	}
	.soon a:hover {
		border-color: var(--text1);
		color: var(--text1);
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
