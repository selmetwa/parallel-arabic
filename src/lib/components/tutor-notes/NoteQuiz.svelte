<script lang="ts">
	import { onMount } from 'svelte';
	import type { GameWord } from '$lib/games/word-pool';
	import type { ResultItem } from '$lib/classroom/metrics';
	import { buildNoteQuiz, type QuizQuestion } from '$lib/helpers/tutor-notes-practice';
	import { saveMissedWords } from '$lib/games/save-missed';
	import { trackEvent } from '$lib/analytics';

	interface Props {
		words: GameWord[];
		dialect: string;
		/** Called once at the end with every answer, e.g. to save the score. */
		onFinish?: (items: ResultItem[]) => void;
	}

	let { words, dialect, onFinish }: Props = $props();

	// Built after mount: the order is random, so server and client would disagree.
	let questions = $state<QuizQuestion[] | null>(null);
	let index = $state(0);
	let picked = $state<number | null>(null);
	let answers = $state<ResultItem[]>([]);
	let missedSaved = $state(0);
	let audio: HTMLAudioElement | null = null;

	const current = $derived(questions?.[index] ?? null);
	const done = $derived(!!questions && index >= questions.length);
	const score = $derived(answers.filter((a) => a.correct).length);
	const missed = $derived(questions ? questions.filter((_, i) => answers[i] && !answers[i].correct).map((q) => q.word) : []);

	function start() {
		questions = buildNoteQuiz(words);
		index = 0;
		picked = null;
		answers = [];
		missedSaved = 0;
		trackEvent('tutor_notes_quiz_started', { words: words.length });
	}

	onMount(() => {
		start();
		return () => audio?.pause();
	});

	function play() {
		if (!current?.word.audioUrl) return;
		audio?.pause();
		audio = new Audio(current.word.audioUrl);
		audio.play().catch(() => {});
	}

	// Listening questions play the word as soon as they appear.
	$effect(() => {
		if (current?.kind === 'listen' && picked === null) play();
	});

	function choose(i: number) {
		if (!current || picked !== null) return;
		picked = i;
		answers.push({
			prompt: current.kind === 'meaning' ? current.word.arabic : current.word.english,
			expected: current.kind === 'meaning' ? current.word.english : current.word.arabic,
			given: current.options[i].label,
			correct: i === current.correctIndex,
			words: [current.word.arabic]
		});
	}

	async function next() {
		if (!questions) return;
		picked = null;
		index++;
		if (index < questions.length) return;
		trackEvent('tutor_notes_quiz_finished', { score, total: questions.length });
		onFinish?.(answers);
		if (missed.length) missedSaved = await saveMissedWords(missed, dialect);
	}

	const promptLabel: Record<QuizQuestion['kind'], string> = {
		meaning: 'What does this mean?',
		arabic: 'How do you say this in Arabic?',
		listen: 'Which word do you hear?'
	};
</script>

{#if !questions}
	<p class="status" aria-busy="true">Getting your quiz ready…</p>
{:else if !questions.length}
	<p class="status">A quiz needs at least 4 words from your notes.</p>
{:else if done}
	<section class="card result" aria-live="polite">
		<p class="score">{score} of {questions.length}</p>
		<p class="verdict">
			{score === questions.length ? 'Every one right.' : score >= questions.length * 0.7 ? 'Nice work.' : 'Worth another go.'}
		</p>
		{#if missed.length}
			<h2>Words to go over</h2>
			<ul class="missed">
				{#each missed as w (w.id)}
					<li>
						<span class="ar" lang="ar" dir="rtl">{w.arabic}</span>
						<span class="tr">{w.transliteration}</span>
						<span class="en">{w.english}</span>
					</li>
				{/each}
			</ul>
			{#if missedSaved}<p class="hint">They're in your review deck now.</p>{/if}
		{/if}
		<button type="button" class="primary" onclick={start}>Another quiz</button>
	</section>
{:else if current}
	<p class="count">Question {index + 1} of {questions.length}</p>
	<section class="card">
		<p class="ask">{promptLabel[current.kind]}</p>
		{#if current.kind === 'listen'}
			<button type="button" class="play" onclick={play} aria-label="Play the word again">
				<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>
			</button>
		{:else if current.kind === 'meaning'}
			<p class="prompt-ar" lang="ar" dir="rtl">{current.prompt}</p>
		{:else}
			<p class="prompt-en">{current.prompt}</p>
		{/if}

		<div class="options">
			{#each current.options as option, i (i)}
				<button
					type="button"
					class={['option', { right: picked !== null && i === current.correctIndex, wrong: picked === i && i !== current.correctIndex }]}
					disabled={picked !== null}
					onclick={() => choose(i)}
				>
					{#if option.transliteration !== undefined}
						<span class="ar" lang="ar" dir="rtl">{option.label}</span>
						{#if picked !== null}<span class="tr">{option.transliteration}</span>{/if}
					{:else}
						{option.label}
					{/if}
				</button>
			{/each}
		</div>

		{#if picked !== null}
			<div class="after">
				<p class="feedback" role="status">
					{#if picked === current.correctIndex}
						Right.
					{:else}
						It's <span lang="ar" dir="rtl">{current.word.arabic}</span>, {current.word.english}.
					{/if}
				</p>
				<button type="button" class="primary" onclick={next}>
					{index + 1 < questions.length ? 'Next' : 'See your score'}
				</button>
			</div>
		{/if}
	</section>
{/if}

<style>
	.status,
	.count {
		color: var(--text2);
		font-size: 0.9rem;
		margin-bottom: 0.6rem;
	}
	.card {
		padding: 1.5rem 1.25rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
	}
	.ask {
		font-weight: 700;
		color: var(--text2);
		text-align: center;
	}
	.prompt-ar {
		margin: 0.75rem 0 1.25rem;
		font-size: 2.2rem;
		text-align: center;
		color: var(--text1);
	}
	.prompt-en {
		margin: 0.75rem 0 1.25rem;
		font-size: 1.5rem;
		font-weight: 700;
		text-align: center;
		color: var(--text1);
	}
	.play {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 4.5rem;
		height: 4.5rem;
		margin: 0.85rem auto 1.25rem;
		border-radius: 50%;
		color: #fff;
		background: #2f7a57;
	}
	.options {
		display: grid;
		gap: 0.55rem;
	}
	@media (min-width: 560px) {
		.options {
			grid-template-columns: 1fr 1fr;
		}
	}
	.option {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-weight: 600;
		color: var(--text1);
	}
	.option:not(:disabled):hover {
		background: var(--tile4);
	}
	.option.right {
		border-color: #22c55e;
		background: color-mix(in srgb, #22c55e 18%, var(--tile2));
	}
	.option.wrong {
		border-color: #d65745;
		background: color-mix(in srgb, #d65745 14%, var(--tile2));
	}
	.option .ar,
	.missed .ar {
		font-size: 1.35rem;
	}
	.tr {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.after {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.feedback {
		font-weight: 600;
	}
	.result {
		text-align: center;
	}
	.score {
		font-size: 2.4rem;
		font-weight: 800;
	}
	.verdict {
		color: var(--text2);
		margin-bottom: 1rem;
	}
	.result h2 {
		margin: 0.5rem 0;
		font-size: 1rem;
		font-weight: 700;
	}
	.missed {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-bottom: 1rem;
	}
	.missed li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.6rem;
	}
	.en {
		color: var(--text2);
	}
	.hint {
		font-size: 0.85rem;
		color: var(--text2);
		margin-bottom: 1rem;
	}
	.primary {
		padding: 0.75rem 1.3rem;
		border-radius: 1rem;
		font-weight: 700;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
	}
</style>
