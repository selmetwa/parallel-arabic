<script lang="ts">
	import type { PageData } from './$types';
	import type { Dialect } from '$lib/types/index';
	import InlineAudioButton from '$lib/components/InlineAudioButton.svelte';
	import ShortEmbed from '$lib/components/ShortEmbed.svelte';
	import LearnDialectCta from '$lib/components/LearnDialectCta.svelte';
	import DialectWordCards from './DialectWordCards.svelte';
	import AdUnit from '$lib/components/AdUnit.svelte';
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

	{#if data.phrases.some((item) => item.responses.length)}
		<section class="mb-10">
			<h2 class="mb-4 text-xl font-bold text-text-300">How people reply</h2>
			<div class="overflow-hidden rounded-xl border border-tile-500">
				{#each data.phrases.filter((item) => item.responses.length) as item (item.dialect)}
					<div class="border-b border-tile-500 bg-tile-300 p-4 last:border-b-0">
						<h3 class="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-text-200">
							{formatDialectName(item.dialect)}
						</h3>
						<ul class="space-y-2">
							{#each item.responses as reply (reply.arabic)}
								<li class="flex flex-wrap items-center gap-x-3 gap-y-1">
									<span class="text-lg font-semibold text-text-300" dir="rtl" lang="ar">{reply.arabic}</span>
									<InlineAudioButton text={reply.arabic} dialect={item.dialect as Dialect} />
									<span class="italic text-text-200">{reply.transliteration}</span>
									<span class="text-text-300">{reply.english}</span>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	{#if data.guide}
		{#each data.guide.sections as section (section.heading)}
			<section class="mb-10">
				<h2 class="mb-3 text-xl font-bold text-text-300">{section.heading}</h2>
				{#each section.body as paragraph, i (i)}
					<p class="mb-3 text-text-200">{paragraph}</p>
				{/each}
				{#if section.expressions}
					<div class="grid gap-3 sm:grid-cols-2">
						{#each section.expressions as expression (expression.arabic + expression.transliteration)}
							<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
								<div class="flex items-center gap-2">
									<p class="text-2xl font-bold text-text-300" dir="rtl" lang="ar">{expression.arabic}</p>
									<InlineAudioButton text={expression.arabic} dialect={expression.dialect} />
								</div>
								<p class="italic text-text-200">{expression.transliteration}</p>
								<p class="font-semibold text-text-300">{expression.english}</p>
								<p class="mt-1 text-xs text-text-200">{expression.where}</p>
								{#if expression.note}
									<p class="mt-2 text-sm text-text-200">{expression.note}</p>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/each}

		<section class="mb-10">
			<h2 class="mb-4 text-xl font-bold text-text-300">Questions people ask</h2>
			<!-- Native <details> keeps every answer in the server-rendered HTML. -->
			<div class="space-y-2">
				{#each data.guide.faqs as faq (faq.question)}
					<details class="rounded-lg border border-tile-500 bg-tile-300 p-4">
						<summary class="cursor-pointer font-semibold text-text-300">{faq.question}</summary>
						<p class="mt-2 text-text-200">{faq.answer}</p>
					</details>
				{/each}
			</div>
		</section>
	{/if}

	<LearnDialectCta source="how-to-say" slug={data.slug} />

	{#if data.short}
		<ShortEmbed short={data.short} label="Hear it in every dialect" />
	{/if}

	{#if data.wordGroup}
		<h2 class="mb-4 text-xl font-bold text-text-300">The word "{data.wordGroup.english}" in each dialect</h2>
		<DialectWordCards entries={data.wordGroup.entries} />
	{/if}

	<AdUnit />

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
