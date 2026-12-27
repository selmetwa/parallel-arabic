<script lang="ts">
	import { resolve } from '$app/paths';
	import LessonSheet from '$lib/components/classroom/LessonSheet.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const n = $derived(data.note);
	const subtitle = $derived(
		`${new Date(n.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${getDialectInfo(n.dialect)?.name ?? n.dialect}`
	);
</script>

<svelte:head><title>Sheet: {n.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back no-print" href={resolve('/notes/[id]', { id: n.id })}>← {n.title}</a>

	{#if data.toGoOver.length}
		<section class="go-over">
			<h2>Words to go over with your tutor</h2>
			<p class="sub">Ones you've missed in quizzes and stories, or forgotten in review.</p>
			<ul>
				{#each data.toGoOver as w (w.arabic)}
					<li>
						<span class="ar" lang="ar" dir="rtl">{w.arabic}</span>
						<span class="tr">{w.transliteration}</span>
						<span class="en">{w.english}</span>
						<span class="why">{w.why}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<LessonSheet items={n.items} selection={n.selection} title={n.title} {subtitle} />
</div>

<style>
	.page {
		max-width: 46rem;
		margin: 0 auto;
		padding: 2.5rem 1rem 6rem;
		color: var(--text1);
	}
	.back {
		display: inline-block;
		margin-bottom: 1rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.go-over {
		margin-bottom: 1.5rem;
		padding: 1.1rem 1.25rem;
		border-radius: 1rem;
		border: 2px solid #f59e0b;
		background: color-mix(in srgb, #f59e0b 10%, var(--tile2));
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 700;
	}
	.sub {
		margin: 0.2rem 0 0.75rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.75rem;
	}
	.ar {
		font-size: 1.3rem;
	}
	.tr,
	.why {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.why {
		margin-left: auto;
		font-style: italic;
	}
	@media print {
		.no-print {
			display: none;
		}
		.page {
			padding: 0;
		}
	}
</style>
