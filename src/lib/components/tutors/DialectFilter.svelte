<script lang="ts">
	// Links to /tutors and each /tutors/<dialect> page, so every filter is a real, crawlable URL.
	import { resolve } from '$app/paths';
	import { DIALECTS } from '$lib/constants/dialects';
	import type { Dialect } from '$lib/types';

	let {
		current,
		counts,
		total
	}: { current: Dialect | null; counts: Record<string, number>; total: number } = $props();

	const dialects = DIALECTS.filter((d) => d.selectable);
</script>

<nav class="filters" aria-label="Filter tutors by dialect">
	<a class="chip" class:on={!current} href={resolve('/tutors')} aria-current={!current ? 'page' : undefined} data-sveltekit-noscroll>
		All <span class="count">{total}</span>
	</a>
	{#each dialects as d (d.key)}
		<a
			class="chip"
			class:on={current === d.key}
			href={resolve('/tutors/[dialect=dialect]', { dialect: d.key })}
			aria-current={current === d.key ? 'page' : undefined}
			data-sveltekit-noscroll
		>
			<span aria-hidden="true">{d.flag}</span>
			{d.shortName}
			<span class="count">{counts[d.key] ?? 0}</span>
		</a>
	{/each}
</nav>

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 1.75rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.4rem 0.85rem;
		border-radius: 999px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text1);
		transition: border-color 0.15s ease, background 0.15s ease;
	}
	.chip:hover {
		border-color: var(--tile6);
	}
	.chip.on {
		border-color: var(--text1);
		background: var(--tile5);
	}
	.count {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
</style>
