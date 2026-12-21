<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { arabicFor } from '$lib/stores/tashkeel.svelte';
	import { curriculumEgyptianV2 } from '$lib/data/curriculum-egyptian-v2';
	import { CHAPTERS, chapterWords } from '$lib/neighborhood/chapters';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import type { Chapter } from '$lib/neighborhood/story/types';
	import Panel from './Panel.svelte';

	interface Props {
		chapter: Chapter;
		signedIn: boolean;
		busy: boolean;
		onNext: () => void;
	}

	let { chapter, signedIn, busy, onNext }: Props = $props();

	const units = untrack(() =>
		curriculumEgyptianV2.flatMap((m) => m.topics).filter((t) => chapter.units.includes(t.id))
	);
	const words = untrack(() => chapterWords(chapter));
	const next = untrack(() => CHAPTERS.find((c) => c.after.includes(chapter.id)));
</script>

<Panel title="Chapter {chapter.number} done!" subtitle={chapter.title}>
	<div class="nb-goals">
		<p class="nb-goals-title">Words and phrases you used ({words.length})</p>
		<ul class="phrases">
			{#each words as p, i (i)}
				<li>
					<span class="nb-arabic" lang="ar" dir="rtl">{arabicFor(p.arabic, p.transliteration, NEIGHBORHOOD_DIALECT)}</span>
					<span class="nb-english">{p.english}</span>
				</li>
			{/each}
		</ul>
	</div>

	{#if units.length}
		<div class="nb-goals">
			<p class="nb-goals-title">Course units covered</p>
			<ul>
				{#each units as u (u.id)}
					<li>
						✓ {u.title} ·
						<a href="{resolve('/lessons/structured/[dialect]', { dialect: NEIGHBORHOOD_DIALECT })}?lessonId={u.id}">full lesson</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if signedIn}
		<p class="nb-note">These phrases are in your <a href={resolve('/review')}>review</a>, and the units count in your course.</p>
	{:else}
		<p class="nb-note">
			<a href="{resolve('/signup')}?next={encodeURIComponent('/neighborhood')}">Make a free account</a> to keep these phrases
			for review.
		</p>
	{/if}

	<button type="button" class="nb-primary" disabled={busy} onclick={onNext}>
		{next ? `Next: ${next.title}` : 'Back to the street'}
	</button>
</Panel>

<style>
	.phrases {
		display: grid;
		gap: 0.25rem;
		margin-top: 0.3rem;
		max-height: 12rem;
		overflow-y: auto;
	}
	.phrases li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
	}
	.phrases .nb-arabic {
		font-size: 1.1rem;
	}
	a {
		text-decoration: underline;
	}
</style>
