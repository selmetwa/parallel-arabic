<script lang="ts">
	import type { PageData } from './$types';
	import type { Dialect } from '$lib/types/index';
	import InlineAudioButton from '$lib/components/InlineAudioButton.svelte';
	import ShortEmbed from '$lib/components/ShortEmbed.svelte';
	import LearnDialectCta from '$lib/components/LearnDialectCta.svelte';
	import { formatDialectName, DIALECT_SHORT } from '$lib/utils/seo';
	import { categoryLabel } from '$lib/data/dictionary';
	import { resolve } from '$app/paths';

	let { data }: { data: PageData } = $props();

	const group = $derived(data.group);

	// Entries arrive grouped by dialect already; split them for one card each.
	const byDialect = $derived(
		group.entries.reduce<{ dialect: string; words: typeof group.entries }[]>((acc, entry) => {
			const last = acc[acc.length - 1];
			if (last?.dialect === entry.dialect) last.words.push(entry);
			else acc.push({ dialect: entry.dialect, words: [entry] });
			return acc;
		}, [])
	);

	const summary = $derived(
		byDialect.map(({ dialect, words }) => ({
			dialect: DIALECT_SHORT[dialect] ?? dialect,
			arabic: words[0].arabic,
			transliteration: words[0].transliteration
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

	<section class="mb-10 grid gap-3 sm:grid-cols-2">
		{#each byDialect as { dialect, words } (dialect)}
			<div class="rounded-xl border-2 border-tile-600 bg-tile-400 p-5">
				<h2 class="mb-3 text-xs font-bold uppercase tracking-[0.1em] text-text-200">
					<a class="hover:text-text-300 hover:underline" href={resolve('/[dialect=dialect]', { dialect })}>{formatDialectName(dialect)}</a>
				</h2>
				<ul class="grid gap-3">
					{#each words as word (word.id)}
						<li>
							<div class="flex items-center gap-2">
								<p class="text-3xl font-bold text-text-300" dir="rtl" lang="ar">{word.arabic}</p>
								<InlineAudioButton
									text={word.arabic}
									dialect={dialect as Dialect}
									audioUrl={word.audioUrl ?? undefined}
								/>
							</div>
							{#if word.transliteration}
								<p class="italic text-text-200">{word.transliteration}</p>
							{/if}
							<a
								class="text-sm text-text-200 underline hover:text-text-300"
								href={resolve('/dictionary/[dialect=dialect]/[slug]', { dialect, slug: word.slug ?? word.id })}
							>
								Plural, root and examples
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</section>

	<LearnDialectCta source="how-to-say" slug={group.slug} />

	{#if data.short}
		<ShortEmbed short={data.short} label="Hear it in every dialect" />
	{/if}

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
