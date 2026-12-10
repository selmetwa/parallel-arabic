<script lang="ts">
	import SpeakSentence from '$lib/components/dialect-shared/speak/SpeakSentence.svelte';
	import type { ResultItem } from '$lib/classroom/metrics';
	import { SPEAKING_PASS, wordsIn } from '$lib/classroom/metrics';
	import type { Dialect } from '$lib/types/index';

	interface Sentence {
		arabic: string;
		arabicTashkeel?: string;
		english: string;
		transliteration: string;
	}

	interface Props {
		sentences: Sentence[];
		words: string[];
		dialect: Dialect;
		onDone: (items: ResultItem[]) => void;
	}

	let { sentences, words, dialect, onDone }: Props = $props();

	let index = $state(0);
	// The best attempt per sentence counts.
	let best: { transcript: string; similarity: number } | null = $state(null);
	const items: ResultItem[] = [];
	const current = $derived(sentences[index]);

	function scored(r: { transcript: string; similarity: number }) {
		if (!best || r.similarity > best.similarity) best = r;
	}

	function next() {
		items.push({
			prompt: current.english,
			expected: current.arabic,
			given: best?.transcript ?? '',
			correct: (best?.similarity ?? 0) >= SPEAKING_PASS,
			words: wordsIn(current.arabic, words)
		});
		best = null;
		if (index + 1 < sentences.length) index++;
		else onDone(items);
	}

	const noop = () => {};
</script>

<p class="count">Sentence {index + 1} of {sentences.length}</p>
<div class="card">
	{#key index}
		<SpeakSentence sentence={current} resetSentences={noop} {dialect} onScored={scored} />
	{/key}
	<div class="foot">
		<span class="hint">
			{#if best}
				Best so far: {Math.round(best.similarity)}% {best.similarity >= SPEAKING_PASS ? '✓' : '(try again, or move on)'}
			{:else}
				Record yourself saying the sentence.
			{/if}
		</span>
		<button type="button" class="btn" onclick={next}>
			{index + 1 < sentences.length ? (best ? 'Next sentence' : 'Skip') : 'Finish'}
		</button>
	</div>
</div>

<style>
	.count {
		margin-bottom: 0.6rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.card {
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 1.25rem;
	}
	.foot {
		margin-top: 1rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.hint {
		font-size: 0.9rem;
		color: var(--text2);
	}
	.btn {
		border-radius: 999px;
		background: var(--text1);
		padding: 0.65rem 1.25rem;
		font-weight: 600;
		color: var(--tile1);
	}
</style>
