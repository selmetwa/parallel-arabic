<script lang="ts">
	import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
	import { buildSheet } from '$lib/classroom/sheet';

	interface Props {
		items: ExtractedItem[];
		selection: number[] | null;
		title: string;
		/** e.g. "Class of 3 Dec · Egyptian Arabic" */
		subtitle?: string;
	}

	let { items, selection, title, subtitle = '' }: Props = $props();

	const sheet = $derived(buildSheet(items, selection));

	let showTashkeel = $state(true);
	let showTransliteration = $state(true);
	let showEnglish = $state(true);

	const ar = (item: ExtractedItem) => (showTashkeel && item.arabicTashkeel) || item.arabic;
</script>

{#snippet line(item: ExtractedItem)}
	<span class="ar" lang="ar" dir="rtl">{ar(item)}</span>
	{#if showTransliteration}<span class="tr">{item.transliteration}</span>{/if}
	{#if showEnglish}<span class="en">{item.english}</span>{/if}
{/snippet}

<article class="sheet">
	<header class="sheet-head">
		<div>
			<h2 class="title">{title}</h2>
			{#if subtitle}<p class="sub">{subtitle}</p>{/if}
		</div>
		<div class="tools no-print">
			<div class="toggles" role="group" aria-label="Show">
				<button type="button" class={['tog', { on: showTashkeel }]} aria-pressed={showTashkeel} onclick={() => (showTashkeel = !showTashkeel)}>
					<span dir="rtl">حَ</span> Tashkeel
				</button>
				<button type="button" class={['tog', { on: showTransliteration }]} aria-pressed={showTransliteration} onclick={() => (showTransliteration = !showTransliteration)}>
					Aa Transliteration
				</button>
				<button type="button" class={['tog', { on: showEnglish }]} aria-pressed={showEnglish} onclick={() => (showEnglish = !showEnglish)}>
					EN English
				</button>
			</div>
			<button type="button" class="print" onclick={() => window.print()}>Print</button>
		</div>
	</header>

	{#if sheet.words.length}
		<section class="block">
			<h3 class="block-title">Words <span class="count">{sheet.wordCount}</span></h3>
			{#each sheet.words as [topic, clusters] (topic)}
				<h4 class="topic">{topic || 'Words'}</h4>
				<ul class="words">
					{#each clusters as cluster, ci (ci)}
						<li class="cluster">
							{#each cluster as w, wi (wi)}
								<div class="word">{@render line(w)}</div>
							{/each}
							{#each cluster.filter((w) => w.explanation) as w, ni (ni)}
								<p class="note">{w.explanation}</p>
							{/each}
						</li>
					{/each}
				</ul>
			{/each}
		</section>
	{/if}

	{#if sheet.grammar.length}
		<section class="block">
			<h3 class="block-title">Grammar <span class="count">{sheet.grammar.length}</span></h3>
			{#each sheet.grammar as g, gi (gi)}
				<div class="grammar">
					<h4 class="g-title">{g.concept.english}</h4>
					{#if g.concept.explanation}<p class="g-text">{g.concept.explanation}</p>{/if}
					<ul class="examples">
						{#if g.sentences.length}
							{#each g.sentences as s, si (si)}
								<li>{@render line(s)}</li>
							{/each}
						{:else}
							<li>{@render line(g.concept)}</li>
						{/if}
					</ul>
				</div>
			{/each}
		</section>
	{/if}

	{#if sheet.sentences.length}
		<section class="block">
			<h3 class="block-title">Sentences from class <span class="count">{sheet.sentences.length}</span></h3>
			<ul class="examples">
				{#each sheet.sentences as s, si (si)}
					<li>{@render line(s)}</li>
				{/each}
			</ul>
		</section>
	{/if}
</article>

<style>
	.sheet {
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
		color: var(--text1);
	}
	.sheet-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--tile4);
	}
	.title {
		font-size: 1.3rem;
		font-weight: 700;
	}
	.sub {
		margin-top: 0.2rem;
		font-size: 0.875rem;
		color: var(--text2);
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.toggles {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.tog,
	.print {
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
	.block {
		margin-top: 1.25rem;
	}
	.block-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 700;
	}
	.count {
		border-radius: 999px;
		background: var(--tile3);
		padding: 0 0.5rem;
		font-size: 0.75rem;
		color: var(--text2);
	}
	.topic {
		margin: 1rem 0 0.4rem;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--text2);
	}
	.words {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--tile4);
		border-radius: 0.9rem;
		overflow: hidden;
	}
	.cluster {
		padding: 0.6rem 0.9rem;
	}
	.cluster + .cluster {
		border-top: 1px solid var(--tile4);
	}
	.word,
	.examples li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.75rem;
		row-gap: 0.1rem;
	}
	.word + .word {
		margin-top: 0.2rem;
	}
	.ar {
		font-size: 1.3rem;
		font-weight: 600;
		line-height: 1.6;
	}
	.tr {
		font-style: italic;
		color: var(--text2);
	}
	.en {
		color: var(--text1);
	}
	.note {
		margin-top: 0.25rem;
		font-size: 0.8rem;
		color: var(--text2);
	}
	.grammar {
		margin-top: 0.75rem;
		border-radius: 0.9rem;
		background: var(--tile2);
		padding: 0.9rem 1rem;
	}
	.g-title {
		font-weight: 700;
	}
	.g-text {
		margin-top: 0.3rem;
		line-height: 1.55;
		color: var(--text2);
	}
	.examples {
		margin-top: 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	.block > .examples {
		border-radius: 0.9rem;
		background: var(--tile2);
		padding: 0.9rem 1rem;
	}

	@media print {
		.no-print {
			display: none;
		}
		.sheet {
			border: 0;
			padding: 0;
		}
	}
</style>
