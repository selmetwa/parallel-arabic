<script lang="ts">
	import LessonReorderStep from '$lib/components/lesson-v2/LessonReorderStep.svelte';
	import LessonWriteStep from '$lib/components/lesson-v2/LessonWriteStep.svelte';
	import type { SentenceItem } from '$lib/schemas/lesson-v2-schema';
	import type { ResultItem } from '$lib/classroom/metrics';
	import { wordsIn } from '$lib/classroom/metrics';
	import type { Dialect } from '$lib/types/index';

	interface Props {
		sentences: SentenceItem[];
		words: string[];
		dialect: Dialect;
		onDone: (items: ResultItem[]) => void;
	}

	let { sentences, words, dialect, onDone }: Props = $props();

	let index = $state(0);
	const items: ResultItem[] = [];
	const current = $derived(sentences[index]);
	// Build with tiles, then type: alternate so both skills get practice.
	const typing = $derived(index % 2 === 1);

	function record(r: { correct: boolean; given: string }) {
		items.push({
			prompt: current.english,
			expected: current.arabic,
			given: r.given,
			correct: r.correct,
			words: wordsIn(current.arabic, words)
		});
	}

	function next() {
		if (index + 1 < sentences.length) index++;
		else onDone(items);
	}
</script>

<p class="count">Sentence {index + 1} of {sentences.length}</p>
<div class="card">
	<p class="eyebrow">{typing ? 'Write' : 'Build'}</p>
	<h2 class="head">{typing ? 'Write the sentence in Arabic' : 'Build the sentence in Arabic'}</h2>
	{#key index}
		{#if typing}
			<LessonWriteStep sentence={current} {dialect} onContinue={next} onResult={record} />
		{:else}
			<LessonReorderStep sentence={current} {dialect} onContinue={next} onResult={record} />
		{/if}
	{/key}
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
	.eyebrow {
		font-size: 0.75rem;
		font-weight: 700;
		text-transform: uppercase;
		color: var(--text2);
	}
	.head {
		margin: 0.25rem 0 1rem;
		font-size: 1.2rem;
		font-weight: 700;
	}
</style>
