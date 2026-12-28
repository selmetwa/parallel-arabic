<script lang="ts">
	import type { PageData } from './$types';
	import ShortEmbed from '$lib/components/ShortEmbed.svelte';
	import LearnDialectCta from '$lib/components/LearnDialectCta.svelte';
	import AdUnit from '$lib/components/AdUnit.svelte';
	import DialectWordCards from './DialectWordCards.svelte';
	import { DIALECT_SHORT } from '$lib/utils/seo';
	import { categoryLabel } from '$lib/data/dictionary';
	import { resolve } from '$app/paths';

	let { data }: { data: Extract<PageData, { kind: 'word' }> } = $props();

	const group = $derived(data.group);

	// One line per dialect, first word only.
	const summary = $derived(
		group.entries
			.filter((entry, i) => group.entries.findIndex((e) => e.dialect === entry.dialect) === i)
			.map((entry) => ({
				dialect: DIALECT_SHORT[entry.dialect] ?? entry.dialect,
				arabic: entry.arabic,
				transliteration: entry.transliteration
			}))
	);
</script>

<article class="mx-auto max-w-3xl px-4 py-8">
	<nav class="mb-6 text-sm text-text-200">
		<a class="underline hover:text-text-300" href={resolve('/arabic-dialects')}>Arabic dialects</a>
		<span class="mx-2">›</span>
		<a class="underline hover:text-text-300" href={resolve('/how-to-say')}>How to say it</a>
	</nav>

	<h1 class="mb-4 text-3xl font-bold text-text-300">How to say "{group.english}" in Arabic</h1>

	<p class="mb-8 text-lg text-text-200">
		{#each summary as item, i (item.dialect)}{#if i > 0}{i === summary.length - 1 ? ' and ' : ', '}{/if}{i === 0 ? 'In' : 'in'} {item.dialect}, "{group.english}" is <span dir="rtl" lang="ar" class="font-semibold text-text-300">{item.arabic}</span>{#if item.transliteration}&nbsp;<span class="italic">({item.transliteration})</span>{/if}{/each}.
	</p>

	<DialectWordCards entries={group.entries} />

	<LearnDialectCta source="how-to-say" slug={group.slug} />

	{#if data.short}
		<ShortEmbed short={data.short} label="Hear it in every dialect" />
	{/if}

	<AdUnit />

	{#if data.related.length}
		<section class="mb-10">
			<h2 class="mb-4 text-xl font-bold text-text-300">
				More {group.category ? categoryLabel(group.category).toLowerCase() : ''} words across dialects
			</h2>
			<ul class="flex flex-wrap gap-2">
				{#each data.related as link (link.slug)}
					<li>
						<a
							class="inline-block rounded-full border border-tile-600 bg-tile-300 px-3 py-1 text-sm text-text-300 hover:bg-tile-400"
							href={resolve('/how-to-say/[slug]', { slug: link.slug })}
						>
							{link.english}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<p class="text-text-200">
		<a class="underline hover:text-text-300" href={resolve('/how-to-say')}>All words compared across dialects</a>
		·
		<a class="underline hover:text-text-300" href={resolve('/arabic-dialects')}>How the dialects differ</a>
	</p>
</article>
