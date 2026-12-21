<script lang="ts">
	import { CHAPTERS } from '$lib/neighborhood/chapters';
	import Panel from './Panel.svelte';

	interface Props {
		/** Start at this chapter; earlier ones count as done. */
		onPick: (chapterId: string, skipped: boolean) => void;
	}

	let { onPick }: Props = $props();

	let choosing = $state(false);
</script>

<Panel title="Welcome to Cairo" titleArabic="أهلًا بيك في مصر" subtitle="Egyptian Arabic · A1">
	{#if !choosing}
		<p>
			Your plane has just touched down. You're moving into a flat in Shubra, and you'll learn the Arabic you need one day
			at a time: the passport booth, the taxi, your new neighbors.
		</p>
		<div class="choices">
			<button type="button" class="nb-primary" onclick={() => onPick(CHAPTERS[0].id, false)}>
				I just landed <span class="hint">I don't know any Arabic</span>
			</button>
			<button type="button" class="nb-btn big" onclick={() => (choosing = true)}>
				I know some Arabic <span class="hint">Choose where to start</span>
			</button>
		</div>
	{:else}
		<p>Start at any chapter. The ones before it count as done.</p>
		<ol class="list">
			{#each CHAPTERS as c (c.id)}
				<li>
					<button type="button" class="nb-reply" onclick={() => onPick(c.id, c.number > 0)}>
						<span class="nb-reply-text">
							<strong>{c.number}. {c.title}</strong>
							<span class="nb-english">{c.brief}</span>
						</span>
					</button>
				</li>
			{/each}
		</ol>
		<button type="button" class="nb-btn" onclick={() => (choosing = false)}>Back</button>
	{/if}
</Panel>

<style>
	.choices {
		display: grid;
		gap: 0.5rem;
	}
	.choices button {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.big {
		padding: 0.55rem 1rem;
		font-size: 1rem;
		font-weight: 700;
	}
	.hint {
		font-size: 0.75rem;
		font-weight: 400;
		opacity: 0.8;
	}
	.list {
		display: grid;
		gap: 0.35rem;
		max-height: 50dvh;
		overflow-y: auto;
	}
</style>
