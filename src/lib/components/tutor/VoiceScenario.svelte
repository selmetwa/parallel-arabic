<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import GuidedLesson from '$lib/components/lesson-v2/GuidedLesson.svelte';
	import ConversationLines from '$lib/components/lesson-v2/ConversationLines.svelte';
	import { clipUrl } from '$lib/guided/clips';
	import type { ChatLine } from '$lib/guided/runner';
	import type { GuidedScript } from '$lib/guided/types';
	import type { Dialect } from '$lib/types/index';
	import { trackEvent } from '$lib/analytics';

	/**
	 * A tutor scenario led by voice: the tutor teaches the phrases, then hands over
	 * to the scene partner. The same player as the speaking lessons, fullscreen.
	 */
	interface Props {
		script: GuidedScript;
		title: string;
		/** Each time a section starts, by number. */
		onStep?: (section: number) => void;
		/** Gets everything that was said, so the page can keep showing it. */
		onClose: (lines: ChatLine[]) => void;
	}
	let { script, title, onStep, onClose }: Props = $props();

	let dialog: HTMLDialogElement;
	let current = $state(0);
	let finished = $state(false);
	/** This conversation, and the ones before it when they go again. */
	let lines = $state.raw<ChatLine[]>([]);
	let earlier: ChatLine[] = [];
	let playing: HTMLAudioElement | null = null;

	const dialect = untrack(() => script.dialect) as Dialect;
	const event = (name: string) =>
		trackEvent(`tutor_voice_scenario_${name}`, { scenario_id: script.topicId, dialect, section: current });
	let roleplay = $derived(script.steps.at(-1)?.roleplay);
	let keep = $derived(roleplay?.missions.map((m) => m.phrase) ?? []);

	/** The recording they practised with, in the same voice. */
	function hear(arabic: string) {
		const clip = script.steps.flatMap((s) => s.beats).find((b) => b.ask?.phrase.arabic === arabic)?.ask?.normal.clip;
		if (!clip) return;
		playing?.pause();
		playing = new Audio(clipUrl(clip));
		playing.play().catch(() => {});
	}

	onMount(() => dialog.showModal());

	function finish() {
		event('finished');
		finished = true;
	}

	function close() {
		if (!finished) event('exited');
		playing?.pause();
		onClose([...earlier, ...lines]);
	}

	function again() {
		playing?.pause();
		earlier = [...earlier, ...lines];
		lines = [];
		current = 0;
		finished = false;
	}
</script>

<dialog bind:this={dialog} aria-label={title} onclose={close}>
	<header>
		<p>{title}</p>
		<button type="button" onclick={() => dialog.close()}>Close</button>
	</header>
	<div class="body">
		{#if finished}
			<div class="end">
				<h2>You just did that in Arabic</h2>
				<p>These are the phrases to keep:</p>
				<ul>
					{#each keep as phrase (phrase.arabic)}
						<li>
							<div>
								<p class="ar" dir="rtl">{phrase.arabicTashkeel}</p>
								<p class="tr">{phrase.transliteration}</p>
								<p>{phrase.english}</p>
							</div>
							<button type="button" class="hear" aria-label="Hear {phrase.english}" onclick={() => hear(phrase.arabic)}>🔊</button>
						</li>
					{/each}
				</ul>
				{#if lines.length}
					<h3>Your conversation</h3>
					<ConversationLines {lines} partner={roleplay?.partner ?? ''} />
				{/if}
				<button type="button" class="primary" onclick={() => dialog.close()}>Done</button>
				<button type="button" class="quiet" onclick={again}>Have the conversation again</button>
			</div>
		{:else}
			<GuidedLesson
				steps={script.steps}
				{current}
				topicId={script.topicId}
				{dialect}
				level="A1"
				showTransliteration
				showTashkeel
				onStep={(i) => {
					current = i;
					onStep?.(i);
				}}
				onDone={finish}
				onLines={(l) => (lines = l)}
			/>
		{/if}
	</div>
</dialog>

<style>
	dialog {
		/* GuidedLesson takes its colours from its parent. */
		--accent: var(--brand);
		--go: #22c55e;
		--go-deep: #15803d;
		width: 100%;
		max-width: none;
		height: 100dvh;
		max-height: none;
		margin: 0;
		border: 0;
		padding: env(safe-area-inset-top) 1rem env(safe-area-inset-bottom);
		background: var(--tile2);
		color: var(--text1);
		overflow-y: auto;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		max-width: 36rem;
		margin-inline: auto;
		padding-block: 0.75rem;
		font-weight: 600;
	}
	header button,
	.quiet {
		min-height: 2.75rem;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 4px;
		cursor: pointer;
	}
	.body {
		max-width: 36rem;
		margin-inline: auto;
		padding-block: 1.5rem 2rem;
	}
	.end {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		text-align: center;
	}
	h3 {
		font-weight: 700;
	}
	.hear {
		min-width: 2.75rem;
		min-height: 2.75rem;
		cursor: pointer;
	}
	h2 {
		font-size: 1.5rem;
		font-weight: 700;
	}
	ul {
		display: grid;
		gap: 0.6rem;
		width: 100%;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.8rem 1rem;
		border: 2px solid var(--tile4);
		border-radius: 1rem;
		background: var(--tile3);
		text-align: start;
	}
	.ar {
		font-size: 1.5rem;
		line-height: 1.6;
		text-align: start;
	}
	.tr {
		color: var(--text2);
	}
	.primary {
		padding: 0.95rem 2rem;
		border-radius: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go-deep);
		cursor: pointer;
	}
</style>
