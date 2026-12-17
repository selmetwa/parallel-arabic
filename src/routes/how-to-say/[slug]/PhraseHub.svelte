<script lang="ts">
	import type { PageData } from './$types';
	import type { Dialect } from '$lib/types/index';
	import InlineAudioButton from '$lib/components/InlineAudioButton.svelte';
	import ShortEmbed from '$lib/components/ShortEmbed.svelte';
	import LearnDialectCta from '$lib/components/LearnDialectCta.svelte';
	import DialectWordCards from './DialectWordCards.svelte';
	import { formatDialectName, DIALECT_SHORT } from '$lib/utils/seo';
	import { resolve } from '$app/paths';

	let { data }: { data: Extract<PageData, { kind: 'phrase' }> } = $props();
</script>

<article class="mx-auto max-w-3xl px-4 py-8">
	<nav class="mb-6 text-sm text-text-200">
		<a class="underline hover:text-text-300" href={resolve('/arabic-dialects')}>Arabic dialects</a>
		<span class="mx-2">›</span>
		<a class="underline hover:text-text-300" href={resolve('/how-to-say')}>How to say it</a>
	</nav>

	<h1 class="mb-4 text-3xl font-bold text-text-300">How to say "{data.english}" in Arabic</h1>

	<p class="mb-8 text-lg text-text-200">
		{#each data.phrases as item, i (item.dialect)}{#if i > 0}{i === data.phrases.length - 1 ? ' and ' : ', '}{/if}{i === 0 ? 'In' : 'in'} {DIALECT_SHORT[item.dialect] ?? item.dialect}, "{data.english}" is <span dir="rtl" lang="ar" class="font-semibold text-text-300">{item.arabicPlain}</span>&nbsp;<span class="italic">({item.transliteration})</span>{/each}.
	</p>

	<section class="mb-10 grid gap-3 sm:grid-cols-2">
		{#each data.phrases as item (item.dialect)}
			<div class="flex flex-col rounded-xl border-2 border-tile-600 bg-tile-400 p-5">
				<h2 class="mb-3 text-xs font-bold uppercase tracking-[0.1em] text-text-200">
					{formatDialectName(item.dialect)}
				</h2>
				<div class="flex items-center gap-2">
					<p class="text-3xl font-bold text-text-300" dir="rtl" lang="ar">{item.arabic}</p>
					<InlineAudioButton text={item.arabicPlain} dialect={item.dialect as Dialect} />
				</div>
				<p class="mb-2 italic text-text-200">{item.transliteration}</p>
				{#if item.literal}
					<p class="mb-2 text-sm text-text-200">Literally: “{item.literal}”</p>
				{/if}
				<p class="mb-3 text-sm text-text-300">{item.usage}</p>
				<a
					class="mt-auto text-sm text-text-200 underline hover:text-text-300"
					href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: item.dialect, phrase: data.slug })}
				>
					More ways to say it, and how people reply
				</a>
			</div>
		{/each}
	</section>

	<LearnDialectCta source="how-to-say" slug={data.slug} />

	{#if data.short}
		<ShortEmbed short={data.short} label="Hear it in every dialect" />
	{/if}

	{#if data.wordGroup}
		<h2 class="mb-4 text-xl font-bold text-text-300">The word "{data.wordGroup.english}" in each dialect</h2>
		<DialectWordCards entries={data.wordGroup.entries} />
	{/if}

	<section class="mb-10">
		<h2 class="mb-4 text-xl font-bold text-text-300">More phrases in every dialect</h2>
		<ul class="flex flex-wrap gap-2">
			{#each data.otherPhrases as link (link.slug)}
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

	<p class="text-text-200">
		<a class="underline hover:text-text-300" href={resolve('/how-to-say')}>All words compared across dialects</a>
		·
		<a class="underline hover:text-text-300" href={resolve('/arabic-dialects')}>How the dialects differ</a>
	</p>
</article>
