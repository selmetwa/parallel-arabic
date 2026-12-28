<script lang="ts">
	import AudioButton from '$lib/components/AudioButton.svelte';
	import type { SentenceItem } from '$lib/schemas/lesson-v2-schema';
	import type { ResultItem } from '$lib/classroom/metrics';
	import { wordsIn } from '$lib/classroom/metrics';
	import type { Dialect } from '$lib/types/index';

	interface Props {
		story: {
			title: string;
			sentences: SentenceItem[];
			questions: { question: string; options: string[]; correctIndex: number }[];
		};
		words: string[];
		dialect: Dialect;
		onDone: (items: ResultItem[]) => void;
	}

	let { story, words, dialect, onDone }: Props = $props();

	let phase: 'read' | 'quiz' = $state('read');
	let showTransliteration = $state(false);
	let showEnglish = $state(false);
	let answers: (number | null)[] = $state([]);
	// Tap a word to see what it means: which line and word is open.
	let open: { line: number; word: number } | null = $state(null);

	/** The words of a line paired with their glosses, when the two line up one to one. */
	function tokens(s: SentenceItem) {
		const shown = (s.arabicTashkeel || s.arabic).split(/\s+/).filter(Boolean);
		const glosses = s.wordAlignments ?? [];
		return shown.length === glosses.length ? shown.map((text, i) => ({ text, gloss: glosses[i] })) : null;
	}
	let checked = $state(false);

	const storyWords = $derived(wordsIn(story.sentences.map((s) => s.arabic).join(' '), words));
	const allAnswered = $derived(story.questions.every((_, i) => answers[i] !== undefined && answers[i] !== null));

	function check() {
		checked = true;
		onDone(
			story.questions.map((q, i) => ({
				prompt: q.question,
				expected: q.options[q.correctIndex],
				given: answers[i] !== null && answers[i] !== undefined ? q.options[answers[i]!] : '',
				correct: answers[i] === q.correctIndex,
				words: storyWords
			}))
		);
	}
</script>

{#if phase === 'read'}
	<article class="card">
		<div class="top">
			<h2 class="title">{story.title}</h2>
			<div class="toggles">
				<button type="button" class={['tog', { on: showTransliteration }]} onclick={() => (showTransliteration = !showTransliteration)}>Transliteration</button>
				<button type="button" class={['tog', { on: showEnglish }]} onclick={() => (showEnglish = !showEnglish)}>English</button>
			</div>
		</div>
		<ol class="lines">
			{#each story.sentences as s, i (i)}
				{@const words = tokens(s)}
				<li>
					<div class="ar-row">
						{#if words}
							<span class="ar" lang="ar" dir="rtl">
								{#each words as w, wi (wi)}
									<button
										type="button"
										class={['word', { open: open?.line === i && open?.word === wi }]}
										aria-expanded={open?.line === i && open?.word === wi}
										onclick={() => (open = open?.line === i && open?.word === wi ? null : { line: i, word: wi })}
									>{w.text}</button>{' '}
								{/each}
							</span>
						{:else}
							<span class="ar" lang="ar" dir="rtl">{s.arabicTashkeel || s.arabic}</span>
						{/if}
						<AudioButton text={s.arabic} {dialect} />
					</div>
					{#if open?.line === i && words?.[open.word]}
						{@const g = words[open.word].gloss}
						<p class="gloss" role="status">
							<span lang="ar" dir="rtl">{g.arabic}</span> · {g.english}{#if g.transliteration} · <span class="gloss-tr">{g.transliteration}</span>{/if}
						</p>
					{/if}
					{#if showTransliteration}<p class="tr">{s.transliteration}</p>{/if}
					{#if showEnglish}<p class="en">{s.english}</p>{/if}
				</li>
			{/each}
		</ol>
		<button type="button" class="btn" onclick={() => (phase = 'quiz')}>I've read it: answer the questions</button>
	</article>
{:else}
	<section class="card">
		<h2 class="title">Questions</h2>
		{#each story.questions as q, qi (qi)}
			<fieldset class="q">
				<legend>{qi + 1}. {q.question}</legend>
				{#each q.options as option, oi (oi)}
					<label
						class={[
							'opt',
							{ right: checked && oi === q.correctIndex, wrong: checked && answers[qi] === oi && oi !== q.correctIndex }
						]}
					>
						<input type="radio" name="q{qi}" value={oi} bind:group={answers[qi]} disabled={checked} />
						{option}
					</label>
				{/each}
			</fieldset>
		{/each}
		{#if !checked}
			<div class="row">
				<button type="button" class="link" onclick={() => (phase = 'read')}>← Back to the story</button>
				<button type="button" class="btn" disabled={!allAnswered} onclick={check}>Check answers</button>
			</div>
		{/if}
	</section>
{/if}

<style>
	.word {
		padding: 0 0.1rem;
		border-radius: 0.35rem;
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	.word:hover,
	.word.open {
		background: color-mix(in srgb, #f59e0b 22%, transparent);
	}
	.gloss {
		margin-top: 0.25rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text1);
	}
	.gloss-tr {
		font-weight: 400;
		color: var(--text2);
	}
	.card {
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 1.25rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.title {
		font-size: 1.25rem;
		font-weight: 700;
	}
	.toggles {
		display: flex;
		gap: 0.35rem;
	}
	.tog {
		border-radius: 999px;
		border: 2px solid var(--tile5);
		padding: 0.25rem 0.7rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
	.tog.on {
		border-color: var(--text1);
		background: var(--text1);
		color: var(--tile1);
	}
	.lines {
		margin: 1rem 0;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	.ar-row {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
	}
	.ar {
		font-size: 1.35rem;
		line-height: 1.7;
	}
	.tr {
		font-style: italic;
		color: var(--text2);
		text-align: right;
	}
	.en {
		color: var(--text2);
		text-align: right;
	}
	.q {
		margin-top: 1rem;
		border: 0;
		padding: 0;
	}
	legend {
		margin-bottom: 0.4rem;
		font-weight: 700;
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.35rem;
		border-radius: 0.75rem;
		border: 2px solid var(--tile5);
		background: var(--tile1);
		padding: 0.55rem 0.8rem;
		cursor: pointer;
	}
	.opt.right {
		border-color: #22c55e;
	}
	.opt.wrong {
		border-color: #d9443a;
	}
	.row {
		margin-top: 1.25rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.link {
		font-weight: 600;
		text-decoration: underline;
		color: var(--text2);
	}
	.btn {
		border-radius: 999px;
		background: var(--text1);
		padding: 0.7rem 1.3rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn:disabled {
		opacity: 0.6;
	}
</style>
