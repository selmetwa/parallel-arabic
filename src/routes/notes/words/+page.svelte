<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import PracticeMenu from '$lib/components/tutor-notes/PracticeMenu.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const dialects = $derived([...new Set(data.notes.map((n) => n.dialect))]);
	let dialect = $state(untrack(() => data.mainDialect ?? ''));
	let noteFilter = $state('');
	let search = $state('');

	const notesInDialect = $derived(data.notes.filter((n) => n.dialect === dialect));
	const inDialect = $derived(data.words.filter((w) => w.dialect === dialect));
	const shown = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return inDialect.filter(
			(w) =>
				(!noteFilter || w.noteId === noteFilter) &&
				(!q || w.english.toLowerCase().includes(q) || w.transliteration.toLowerCase().includes(q) || w.arabic.includes(q))
		);
	});
	const missedCount = $derived(inDialect.filter((w) => w.missedOften).length);
</script>

<svelte:head><title>All your class words | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes')}>← Tutor notes</a>
	<h1>All your class words</h1>

	{#if !data.words.length}
		<p class="lede">Words from your tutor notes collect here. <a href={resolve('/notes/new')}>Add your notes</a> to start.</p>
	{:else}
		<p class="lede">
			{inDialect.length} words from {notesInDialect.length} {notesInDialect.length === 1 ? 'set of notes' : 'sets of notes'}, each
			listed once{#if missedCount}. The {missedCount} you miss most are at the top{/if}.
		</p>

		{#if dialects.length > 1}
			<div class="chips" role="group" aria-label="Dialect">
				{#each dialects as d (d)}
					<button
						type="button"
						class={['chip', { on: dialect === d }]}
						aria-pressed={dialect === d}
						onclick={() => {
							dialect = d;
							noteFilter = '';
						}}>{getDialectInfo(d)?.flag} {getDialectInfo(d)?.name ?? d}</button
					>
				{/each}
			</div>
		{/if}

		{#if inDialect.length >= 3}
			<PracticeMenu notesId="all" {dialect} wordCount={inDialect.length} />
		{/if}

		<div class="filters">
			<label>
				<span class="sr-only">Search</span>
				<input type="search" placeholder="Search words" bind:value={search} />
			</label>
			<label>
				<span class="sr-only">From notes</span>
				<select bind:value={noteFilter}>
					<option value="">All notes</option>
					{#each notesInDialect as n (n.id)}
						<option value={n.id}>{n.title}</option>
					{/each}
				</select>
			</label>
		</div>

		<ul class="words">
			{#each shown as w (w.noteId + w.arabic)}
				<li class={{ missed: w.missedOften }}>
					<span class="ar" lang="ar" dir="rtl">{w.arabic}</span>
					<span class="tr">{w.transliteration}</span>
					<span class="en">{w.english}</span>
					<a class="tag" href={resolve('/notes/[id]', { id: w.noteId })}>{w.noteTitle}</a>
					{#if w.right || w.wrong}
						<span class="counts" title="Right and wrong in quizzes and stories">✓{w.right} ✗{w.wrong}</span>
					{/if}
				</li>
			{:else}
				<li class="empty">No words match.</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.page {
		max-width: 46rem;
		margin: 0 auto;
		padding: 2.5rem 1rem 6rem;
		color: var(--text1);
	}
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	h1 {
		margin: 0.5rem 0 0.5rem;
		font-size: 1.7rem;
		font-weight: 800;
	}
	.lede {
		color: var(--text2);
		line-height: 1.5;
	}
	.lede a {
		text-decoration: underline;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 1rem;
	}
	.chip {
		padding: 0.35rem 0.85rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.chip.on {
		background: var(--text1);
		border-color: var(--text1);
		color: var(--tile2);
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 1.5rem 0 0.75rem;
	}
	.filters label {
		flex: 1 1 12rem;
	}
	.filters input,
	.filters select {
		width: 100%;
		padding: 0.6rem 0.8rem;
		border-radius: 0.8rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
	}
	.words {
		border: 2px solid var(--tile5);
		border-radius: 1rem;
		overflow: hidden;
		background: var(--tile2);
	}
	.words li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.75rem;
		padding: 0.75rem 1rem;
	}
	.words li + li {
		border-top: 1px solid var(--tile5);
	}
	.words li.missed {
		background: color-mix(in srgb, #f59e0b 9%, var(--tile2));
	}
	.ar {
		font-size: 1.3rem;
	}
	.tr,
	.counts {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.tag {
		margin-left: auto;
		padding: 0.1rem 0.55rem;
		border-radius: 100px;
		background: var(--tile3);
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
	.empty {
		color: var(--text2);
	}
</style>
