<script lang="ts">
	import { resolve } from '$app/paths';
	import type { DiaryGrammar } from '$lib/helpers/diary-grammar';

	/**
	 * A few grammar points from the learner's Tutor Notes to use in today's entry. Newest notes first.
	 * Each is one line (pattern and label); tapping it shows the explanation.
	 */
	let { points }: { points: DiaryGrammar[] } = $props();

	const PER_PAGE = 3;
	let start = $state(0);
	const shown = $derived(
		points.length <= PER_PAGE
			? points
			: Array.from({ length: PER_PAGE }, (_, i) => points[(start + i) % points.length])
	);

	function showOthers() {
		start = (start + PER_PAGE) % points.length;
	}
</script>

{#if points.length}
	<section class="grammar" aria-label="Grammar to try">
		<div class="head">
			<h2>Grammar to try</h2>
			{#if points.length > PER_PAGE}
				<button type="button" class="others" onclick={showOthers}>Show others</button>
			{/if}
		</div>
		<div class="points">
			{#each shown as g (g.dialect + g.title)}
				<details class="point">
					<summary>
						<span class="pattern" dir="rtl">{g.pattern}</span>
						<span class="title">{g.title}</span>
					</summary>
					{#if g.explanation}
						<p class="explanation">{g.explanation}</p>
					{/if}
					<a class="from" href={resolve('/notes/[id]', { id: g.noteId })}>From {g.noteTitle}</a>
				</details>
			{/each}
		</div>
	</section>
{/if}

<style>
	.grammar {
		margin: 0.25rem 0 1rem;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.4rem;
	}
	h2 {
		font-size: 0.75rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--text2);
	}
	.others {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.points {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		align-items: start;
		gap: 0.5rem;
	}
	.point {
		min-width: 0;
		padding: 0.5rem 0.75rem;
		border-radius: 0.75rem;
		border: 1px solid var(--tile5);
		background: var(--tile2);
	}
	summary {
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.pattern,
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pattern {
		font-size: 1.05rem;
		font-weight: 700;
		color: var(--text1);
		text-align: left;
	}
	.title {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.point[open] .title {
		white-space: normal;
	}
	.explanation {
		margin-top: 0.4rem;
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--text2);
	}
	.from {
		display: inline-block;
		margin-top: 0.35rem;
		font-size: 0.75rem;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
