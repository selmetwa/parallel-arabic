<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Dialect } from '$lib/types/index';
	import type { ConversationLine, VocabItem } from '$lib/schemas/lesson-v2-schema';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import LessonSayLine from './LessonSayLine.svelte';
	import { playArabic, stopArabic } from '$lib/helpers/play-arabic';
	import { hapticTap } from '$lib/helpers/haptics';

	/**
	 * A short scripted conversation: hear it through, answer a question about it,
	 * then play your side (the partner's lines play by themselves).
	 */
	interface Props {
		title: string;
		roles: { a: string; b: string };
		learnerRole: 'a' | 'b';
		lines: ConversationLine[];
		comprehension?: { question: string; options: string[]; correctIndex: number };
		vocab: VocabItem[];
		dialect: Dialect;
		showTransliteration: boolean;
		showTashkeel: boolean;
		showEnglish: boolean;
		onContinue: () => void;
	}

	let {
		title,
		roles,
		learnerRole,
		lines,
		comprehension,
		vocab,
		dialect,
		showTransliteration,
		showTashkeel,
		showEnglish,
		onContinue
	}: Props = $props();

	let phase = $state<'listen' | 'quiz' | 'perform' | 'done'>('listen');
	let playingIndex = $state<number | null>(null);
	let revealed = $state<number[]>([]);
	let picked = $state<number | null>(null);
	let turn = $state(0);
	// Bumped on every phase/turn change so a line still playing from before stops driving the flow.
	let run = 0;

	const display = (l: ConversationLine) => (showTashkeel && l.arabicTashkeel) || l.arabic;
	const isMine = (l: ConversationLine) => l.speaker === learnerRole;

	async function playAll() {
		const token = ++run;
		for (let i = 0; i < lines.length; i++) {
			if (token !== run) return;
			playingIndex = i;
			try {
				await playArabic(lines[i].arabic, dialect);
			} catch {
				break;
			}
		}
		if (token === run) playingIndex = null;
	}

	function toggleReveal(i: number) {
		revealed = revealed.includes(i) ? revealed.filter((r) => r !== i) : [...revealed, i];
	}

	function startPerform() {
		run++;
		stopArabic();
		playingIndex = null;
		turn = 0;
		phase = 'perform';
		advanceIfPartner();
	}

	function afterListen() {
		run++;
		stopArabic();
		playingIndex = null;
		if (comprehension) phase = 'quiz';
		else startPerform();
	}

	/** Partner lines play by themselves, then hand the turn on. */
	async function advanceIfPartner() {
		const token = ++run;
		while (turn < lines.length && !isMine(lines[turn])) {
			try {
				await playArabic(lines[turn].arabic, dialect);
			} catch {
				return; // no audio: the learner taps Next
			}
			if (token !== run) return;
			turn++;
		}
		if (turn >= lines.length) phase = 'done';
	}

	function nextTurn() {
		turn++;
		if (turn >= lines.length) phase = 'done';
		else advanceIfPartner();
	}

	onDestroy(() => {
		run++;
		stopArabic();
	});
</script>

<div class="convo">
	<div class="eyebrow">Conversation</div>
	<h2 class="head">{title}</h2>
	<p class="cast">
		<strong>{roles[learnerRole === 'a' ? 'b' : 'a']}</strong> and <strong>{roles[learnerRole]}</strong>
	</p>

	{#if phase === 'listen'}
		<p class="ask">Listen first.{showEnglish ? '' : ' Tap a line to see what it means.'}</p>
		<button class="play" onclick={playAll}>
			{playingIndex === null ? '▶ Play the conversation' : '↻ Play again'}
		</button>
		<ol class="lines">
			{#each lines as l, i (i)}
				<li class="bubble" class:mine={isMine(l)} class:playing={playingIndex === i}>
					<span class="who">{roles[l.speaker]}</span>
					<button class="bubble-body" onclick={() => toggleReveal(i)} aria-expanded={revealed.includes(i)}>
						<span class="ar" dir="rtl">{display(l)}</span>
						{#if showTransliteration}<span class="tr">{l.transliteration}</span>{/if}
						{#if showEnglish || revealed.includes(i)}<span class="en">{l.english}</span>{/if}
					</button>
					<AudioButton text={l.arabic} {dialect} />
				</li>
			{/each}
		</ol>
		<button class="primary" onclick={afterListen}>{comprehension ? 'Next' : 'Your turn'}</button>
	{:else if phase === 'quiz' && comprehension}
		<p class="ask">{comprehension.question}</p>
		<div class="options">
			{#each comprehension.options as opt, i (i)}
				<button
					class="opt"
					class:correct={picked !== null && i === comprehension.correctIndex}
					class:wrong={picked === i && i !== comprehension.correctIndex}
					disabled={picked !== null}
					onclick={() => {
						picked = i;
						if (i === comprehension.correctIndex) hapticTap();
					}}>{opt}</button
				>
			{/each}
		</div>
		{#if picked !== null}
			<button class="primary" onclick={startPerform}>Your turn: play {roles[learnerRole]}</button>
		{/if}
	{:else}
		<p class="ask">
			{phase === 'done' ? 'You did the whole conversation.' : `You are ${roles[learnerRole]}. Say your lines out loud.`}
		</p>
		<ol class="lines">
			{#each lines.slice(0, phase === 'done' ? lines.length : turn + (isMine(lines[turn]) ? 0 : 1)) as l, i (i)}
				<li class="bubble" class:mine={isMine(l)} class:playing={phase === 'perform' && i === turn}>
					<span class="who">{roles[l.speaker]}</span>
					<div class="bubble-body">
						<span class="ar" dir="rtl">{display(l)}</span>
						{#if showTransliteration}<span class="tr">{l.transliteration}</span>{/if}
						<span class="en">{l.english}</span>
					</div>
					<AudioButton text={l.arabic} {dialect} />
				</li>
			{/each}
		</ol>

		{#if phase === 'perform' && turn < lines.length}
			{#if isMine(lines[turn])}
				{#key turn}
					<div class="your-turn">
						<p class="say-this">Say: <strong>{lines[turn].english}</strong></p>
						<LessonSayLine
							target={{ ...lines[turn], arabicTashkeel: showTashkeel ? lines[turn].arabicTashkeel : '' }}
							keyWords={lines[turn].keyWords}
							{vocab}
							{dialect}
							{showTransliteration}
							{showTashkeel}
							continueLabel="Next"
							onDone={nextTurn}
						/>
					</div>
				{/key}
			{:else}
				<button class="ghost-next" onclick={nextTurn}>Next ›</button>
			{/if}
		{:else}
			<button class="primary" onclick={onContinue}>Continue</button>
		{/if}
	{/if}
</div>

<style>
	.convo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.eyebrow {
		align-self: flex-start;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, var(--accent) 16%, var(--tile3));
		border-radius: 100px;
		padding: 0.22rem 0.65rem;
	}
	.head {
		margin-top: -0.3rem;
		font-size: 1.4rem;
		font-weight: 600;
		line-height: 1.2;
		color: var(--text1);
	}
	.cast,
	.ask {
		color: var(--text2);
	}
	.play {
		align-self: flex-start;
		padding: 0.55rem 1.1rem;
		border-radius: 100px;
		font-weight: 600;
		color: #fff;
		background: var(--accent);
		box-shadow: 0 3px 0 var(--deep);
		cursor: pointer;
	}
	.lines {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		list-style: none;
		padding: 0;
	}
	.bubble {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas:
			'who who'
			'body audio';
		align-items: center;
		gap: 0.2rem 0.5rem;
		max-width: 88%;
		padding: 0.7rem 0.9rem;
		border-radius: 1rem 1rem 1rem 0.3rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
		transition: border-color 0.2s ease;
	}
	.bubble.mine {
		align-self: flex-end;
		border-radius: 1rem 1rem 0.3rem 1rem;
		background: color-mix(in srgb, var(--accent) 10%, var(--tile2));
	}
	.bubble.playing {
		border-color: var(--accent);
	}
	.who {
		grid-area: who;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--text2);
	}
	.bubble-body {
		grid-area: body;
		display: grid;
		gap: 0.15rem;
		text-align: start;
		background: none;
		cursor: pointer;
	}
	div.bubble-body {
		cursor: default;
	}
	.ar {
		font-size: 1.35rem;
		line-height: 1.45;
		color: var(--text1);
	}
	.tr {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.en {
		font-size: 0.85rem;
		color: var(--text2);
		font-style: italic;
	}
	.options {
		display: grid;
		gap: 0.55rem;
	}
	.opt {
		padding: 0.8rem 1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-weight: 600;
		text-align: start;
		cursor: pointer;
	}
	.opt.correct {
		border-color: #22c55e;
		background: color-mix(in srgb, #22c55e 12%, var(--tile2));
	}
	.opt.wrong {
		border-color: #ef4444;
		background: color-mix(in srgb, #ef4444 10%, var(--tile2));
	}
	.your-turn {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 2px dashed var(--accent);
	}
	.say-this {
		text-align: center;
		color: var(--text1);
	}
	.ghost-next {
		align-self: center;
		padding: 0.45rem 1.1rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
	}
	.primary {
		padding: 0.95rem 1.2rem;
		border-radius: 1rem;
		font-size: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go, #22c55e);
		box-shadow: 0 4px 0 var(--go-deep, #15803d);
		cursor: pointer;
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: none;
	}
	@media (max-width: 560px) {
		.bubble {
			max-width: 100%;
		}
	}
</style>
