<script lang="ts">
	import type { PageData } from './$types';
	import { formatDialectName } from '$lib/utils/seo';
	import { dictionaryHref } from '$lib/data/dictionary';

	let { data }: { data: PageData } = $props();

	const dialectName = $derived(formatDialectName(data.dialect));
	const pageHref = (n: number) => `/dictionary/${data.dialect}/topic/${data.topic}${n > 1 ? `?page=${n}` : ''}`;
</script>

<div class="mx-auto max-w-3xl px-4 py-8">
	<a
		href="/dictionary/{data.dialect}"
		class="mb-6 inline-flex items-center gap-1 text-sm text-text-200 transition-colors hover:text-text-300"
	>
		← {dialectName} dictionary
	</a>

	<h1 class="text-3xl font-bold tracking-tight text-text-300">{data.label} in {dialectName}</h1>
	<p class="mt-2 text-text-200">
		{data.total}
		{data.total === 1 ? 'word' : 'words'}{data.pages > 1 ? `, page ${data.page} of ${data.pages}` : ''}.
	</p>

	<ul class="mt-6 divide-y divide-tile-500 overflow-hidden rounded-xl border border-tile-500 bg-tile-300">
		{#each data.words as word (word.id)}
			<li>
				<a
					href={dictionaryHref(data.dialect, word)}
					class="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-tile-400"
				>
					<div class="min-w-0 flex-1">
						<p class="font-semibold text-text-300">{word.english}</p>
						{#if word.transliteration}
							<p class="text-sm italic text-text-200">{word.transliteration}</p>
						{/if}
					</div>
					<p class="text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{word.arabic}</p>
				</a>
			</li>
		{/each}
	</ul>

	{#if data.pages > 1}
		<nav class="mt-6 flex flex-wrap gap-2" aria-label="Pages">
			{#each { length: data.pages } as _, i (i)}
				{#if i + 1 === data.page}
					<span class="rounded-lg border border-tile-400 bg-tile-500 px-3 py-1 text-sm font-semibold text-text-300" aria-current="page">{i + 1}</span>
				{:else}
					<a href={pageHref(i + 1)} class="rounded-lg border border-tile-600 bg-tile-300 px-3 py-1 text-sm text-text-200 hover:text-text-300">{i + 1}</a>
				{/if}
			{/each}
		</nav>
	{/if}
</div>
