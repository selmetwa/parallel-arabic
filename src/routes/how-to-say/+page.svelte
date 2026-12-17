<script lang="ts">
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';

	let { data }: { data: PageData } = $props();

	const sections = $derived(
		data.words.reduce<{ letter: string; words: typeof data.words }[]>((acc, word) => {
			const first = word.english.replace(/^[^a-z0-9]+/i, '').charAt(0).toUpperCase();
			const letter = /[A-Z]/.test(first) ? first : '#';
			const last = acc[acc.length - 1];
			if (last?.letter === letter) last.words.push(word);
			else acc.push({ letter, words: [word] });
			return acc;
		}, [])
	);
</script>

<div class="mx-auto max-w-4xl px-4 py-8">
	<nav class="mb-6 text-sm text-text-200">
		<a class="underline hover:text-text-300" href={resolve('/arabic-dialects')}>Arabic dialects</a>
	</nav>

	<h1 class="mb-3 text-3xl font-bold text-text-300">How to say it in Arabic</h1>
	<p class="mb-6 text-lg text-text-200">
		{data.words.length.toLocaleString('en-US')} everyday words, each shown in every dialect that has it: Egyptian,
		Levantine, Moroccan Darija, Gulf, Iraqi, Saudi and Modern Standard Arabic.
	</p>

	<section class="mb-10 scroll-mt-20" id="phrases">
		<h2 class="mb-3 border-b border-tile-600 pb-1 text-xl font-bold text-text-300">Phrases</h2>
		<ul class="flex flex-wrap gap-2">
			{#each data.phrases as phrase (phrase.slug)}
				<li>
					<a
						class="inline-block rounded-full border border-tile-600 bg-tile-300 px-3 py-1 text-sm text-text-300 hover:bg-tile-400"
						href={resolve('/how-to-say/[slug]', { slug: phrase.slug })}
					>
						{phrase.english}
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<nav class="mb-8 flex flex-wrap gap-1" aria-label="Jump to letter">
		{#each sections as section (section.letter)}
			<a
				class="rounded-md border border-tile-600 bg-tile-300 px-2.5 py-1 text-sm font-semibold text-text-300 hover:bg-tile-400"
				href="#letter-{section.letter}"
			>
				{section.letter}
			</a>
		{/each}
	</nav>

	{#each sections as section (section.letter)}
		<section class="mb-8 scroll-mt-20" id="letter-{section.letter}">
			<h2 class="mb-3 border-b border-tile-600 pb-1 text-xl font-bold text-text-300">{section.letter}</h2>
			<ul class="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
				{#each section.words as word (word.slug)}
					<li>
						<a class="text-text-200 underline-offset-2 hover:text-text-300 hover:underline" href={resolve('/how-to-say/[slug]', { slug: word.slug })}>
							{word.english}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
