<script lang="ts">
	import type { PageData } from './$types';
	import type { Dialect } from '$lib/types/index';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import SaveButton from '$lib/components/SaveButton.svelte';
	import AdUnit from '$lib/components/AdUnit.svelte';
	import { formatDialectName } from '$lib/utils/seo';
	import { dictionaryHref, type DictionaryDetails } from '$lib/data/dictionary';

	let { data }: { data: PageData } = $props();

	const dialectName = $derived(formatDialectName(data.dialect));

	// Cached details come with the page. Otherwise they're generated the first
	// time anyone opens a word, so they load after the page rather than
	// holding it up.
	let fetched = $state<DictionaryDetails | null>(null);
	let failed = $state(false);
	const details = $derived(data.details ?? fetched);

	$effect(() => {
		const url = `/api/dictionary/${data.dialect}/${data.word.id}`;
		let cancelled = false;
		fetched = null;
		failed = false;
		if (data.details) return;
		fetch(url)
			.then((res) => (res.ok ? res.json() : Promise.reject()))
			.then((d: DictionaryDetails) => {
				if (!cancelled) fetched = d;
			})
			.catch(() => {
				if (!cancelled) failed = true;
			});
		return () => {
			cancelled = true;
		};
	});
</script>

<div class="mx-auto max-w-2xl px-4 py-8">
	<a
		href="/dictionary/{data.dialect}"
		class="mb-6 inline-flex items-center gap-1 text-sm text-text-200 transition-colors hover:text-text-300"
	>
		← {dialectName} dictionary
	</a>

	<section class="rounded-2xl border border-tile-500 bg-tile-300 p-6 text-center">
		<p class="text-5xl font-bold text-text-300" dir="rtl" lang="ar">{data.word.arabic}</p>
		<p class="mt-2 text-lg italic text-text-200">{data.word.transliteration}</p>
		<p class="mt-1 text-xl font-semibold text-text-300">{data.word.english}</p>
		{#if data.topic}
			<a class="mt-2 inline-block text-xs text-text-200 underline hover:text-text-300" href="/dictionary/{data.dialect}/topic/{data.topic.slug}">
				{data.topic.label}
			</a>
		{/if}

		<div class="mx-auto mt-5 flex max-w-sm flex-col gap-2 sm:flex-row">
			<div class="flex-1">
				<AudioButton
					text={data.word.arabic}
					dialect={data.dialect as Dialect}
					audioUrl={data.word.audioUrl ?? undefined}
					className="w-full"
				>
					Listen
				</AudioButton>
			</div>
			<div class="flex-1">
				<SaveButton
					className=""
					objectToSave={{
						arabic: data.word.arabic,
						english: data.word.english,
						transliterated: data.word.transliteration
					}}
					type="Word"
				/>
			</div>
		</div>
	</section>

	<section class="mt-6" aria-live="polite">
		{#if failed}
			<p class="rounded-xl border border-tile-500 bg-tile-300 p-4 text-text-200">
				Couldn't load the grammar details for this word. Try again in a moment.
			</p>
		{:else if !details}
			<p class="rounded-xl border border-tile-500 bg-tile-300 p-4 text-text-200" role="status">
				Looking up gender, plural, root and examples…
			</p>
		{:else}
			<dl class="grid gap-3 sm:grid-cols-2">
				{#if details.pos}
					<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
						<dt class="text-xs font-bold uppercase tracking-[0.1em] text-text-200">Part of speech</dt>
						<dd class="mt-1 font-semibold capitalize text-text-300">{details.pos}</dd>
					</div>
				{/if}
				{#if details.gender}
					<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
						<dt class="text-xs font-bold uppercase tracking-[0.1em] text-text-200">Gender</dt>
						<dd class="mt-1 font-semibold capitalize text-text-300">{details.gender}</dd>
					</div>
				{/if}
				{#if details.pluralArabic}
					<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
						<dt class="text-xs font-bold uppercase tracking-[0.1em] text-text-200">Plural</dt>
						<dd class="mt-1 text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{details.pluralArabic}</dd>
						{#if details.pluralTransliteration}
							<dd class="text-sm italic text-text-200">{details.pluralTransliteration}</dd>
						{/if}
					</div>
				{/if}
				{#if details.presentArabic}
					<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
						<dt class="text-xs font-bold uppercase tracking-[0.1em] text-text-200">Present (he)</dt>
						<dd class="mt-1 text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{details.presentArabic}</dd>
						{#if details.presentTransliteration}
							<dd class="text-sm italic text-text-200">{details.presentTransliteration}</dd>
						{/if}
					</div>
				{/if}
				{#if details.root}
					<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
						<dt class="text-xs font-bold uppercase tracking-[0.1em] text-text-200">Root</dt>
						<dd class="mt-1 text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{details.root}</dd>
						<dd class="text-xs text-text-200">
							<a class="underline hover:text-text-300" href="/grammar/{data.dialect}/verb-forms">What's a root?</a>
						</dd>
					</div>
				{/if}
			</dl>

			{#if details.examples.length}
				<h2 class="mb-3 mt-8 text-sm font-bold uppercase tracking-[0.1em] text-text-200">Examples</h2>
				<ul class="grid gap-2">
					{#each details.examples as ex, i (i)}
						<li class="rounded-xl border border-tile-500 bg-tile-300 p-4">
							<p class="text-right text-xl font-semibold text-text-300" dir="rtl" lang="ar">{ex.arabic}</p>
							<p class="mt-1 text-sm italic text-text-200">{ex.transliteration}</p>
							<p class="text-text-300">{ex.english}</p>
						</li>
					{/each}
				</ul>
			{/if}

			{#if details.conjugationSlug || details.wordPageSlug}
				<div class="mt-8 flex flex-wrap gap-3">
					{#if details.conjugationSlug}
						<a
							href="/{data.dialect}/conjugations/{details.conjugationSlug}"
							class="rounded-xl border-2 border-tile-600 bg-tile-500 px-4 py-2 font-semibold text-text-300 hover:bg-tile-600"
						>
							Full conjugation table
						</a>
					{/if}
					{#if details.wordPageSlug}
						<a
							href="/{data.dialect}/word/{details.wordPageSlug}"
							class="rounded-xl border-2 border-tile-600 bg-tile-300 px-4 py-2 font-semibold text-text-300 hover:bg-tile-400"
						>
							More examples from stories
						</a>
					{/if}
				</div>
			{/if}
		{/if}
	</section>

	<AdUnit />

	{#if data.otherDialects?.entries.length}
		<section class="mt-10">
			<h2 class="mb-3 text-sm font-bold uppercase tracking-[0.1em] text-text-200">In other dialects</h2>
			<ul class="grid gap-2 sm:grid-cols-2">
				{#each data.otherDialects.entries as other (other.dialect + other.id)}
					<li>
						<a
							class="block rounded-xl border border-tile-500 bg-tile-300 p-4 hover:bg-tile-400"
							href={other.href}
						>
							<span class="block text-xs text-text-200">{formatDialectName(other.dialect)}</span>
							<span class="block text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{other.arabic}</span>
							{#if other.transliteration}
								<span class="block text-sm italic text-text-200">{other.transliteration}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
			<a
				class="mt-3 inline-block text-sm text-text-200 underline hover:text-text-300"
				href="/how-to-say/{data.otherDialects.slug}"
			>
				Compare "{data.word.english}" across every dialect
			</a>
		</section>
	{/if}

	{#if data.sameRoot.length}
		<section class="mt-10">
			<h2 class="mb-3 text-sm font-bold uppercase tracking-[0.1em] text-text-200">
				Same root{data.details?.root ? `: ${data.details.root}` : ''}
			</h2>
			<ul class="grid gap-2 sm:grid-cols-2">
				{#each data.sameRoot as word (word.id)}
					<li>
						<a class="flex items-center gap-3 rounded-xl border border-tile-500 bg-tile-300 px-4 py-3 hover:bg-tile-400" href={dictionaryHref(data.dialect, word)}>
							<span class="min-w-0 flex-1 truncate text-text-300">{word.english}</span>
							<span class="text-xl font-semibold text-text-300" dir="rtl" lang="ar">{word.arabic}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.topic && data.neighbours.length}
		<section class="mt-10">
			<h2 class="mb-3 text-sm font-bold uppercase tracking-[0.1em] text-text-200">More in {data.topic.label}</h2>
			<ul class="grid gap-2 sm:grid-cols-2">
				{#each data.neighbours as word (word.id)}
					<li>
						<a class="flex items-center gap-3 rounded-xl border border-tile-500 bg-tile-300 px-4 py-3 hover:bg-tile-400" href={dictionaryHref(data.dialect, word)}>
							<span class="min-w-0 flex-1 truncate text-text-300">{word.english}</span>
							<span class="text-xl font-semibold text-text-300" dir="rtl" lang="ar">{word.arabic}</span>
						</a>
					</li>
				{/each}
			</ul>
			<a class="mt-3 inline-block text-sm text-text-200 underline hover:text-text-300" href="/dictionary/{data.dialect}/topic/{data.topic.slug}">
				All {data.topic.label.toLowerCase()} words in {dialectName}
			</a>
		</section>
	{/if}
</div>
