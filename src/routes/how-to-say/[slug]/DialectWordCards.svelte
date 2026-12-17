<script module lang="ts">
	export interface WordCardEntry {
		dialect: string;
		id: string;
		arabic: string;
		transliteration: string;
		audioUrl: string | null;
		slug: string | null;
	}
</script>

<script lang="ts">
	import type { Dialect } from '$lib/types/index';
	import InlineAudioButton from '$lib/components/InlineAudioButton.svelte';
	import { formatDialectName } from '$lib/utils/seo';
	import { resolve } from '$app/paths';

	let { entries }: { entries: WordCardEntry[] } = $props();

	// Entries arrive grouped by dialect already; split them for one card each.
	const byDialect = $derived(
		entries.reduce<{ dialect: string; words: WordCardEntry[] }[]>((acc, entry) => {
			const last = acc[acc.length - 1];
			if (last?.dialect === entry.dialect) last.words.push(entry);
			else acc.push({ dialect: entry.dialect, words: [entry] });
			return acc;
		}, [])
	);
</script>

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
