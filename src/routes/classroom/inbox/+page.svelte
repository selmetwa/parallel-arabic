<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const fmt = (ms: number) =>
		new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
</script>

<svelte:head><title>Notifications | Classroom</title></svelte:head>

<h1>Notifications</h1>

{#if data.items.length === 0}
	<p class="empty">Nothing yet. You'll see students joining and finishing their work here.</p>
{:else}
	<ul class="list">
		{#each data.items as item (item.id)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built server-side from known routes -->
				<a href={item.href} class={['item', { unread: item.unread }]}>
					<span class="text">{item.text}</span>
					<span class="at">{fmt(item.at)}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	h1 {
		margin-bottom: 1rem;
		font-size: 1.6rem;
		font-weight: 700;
	}
	.empty {
		border-radius: 1rem;
		border: 1px dashed var(--tile6);
		padding: 2rem 1rem;
		text-align: center;
		color: var(--text2);
	}
	.list {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.item {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 0.85rem 1rem;
	}
	.item.unread {
		border-left: 4px solid var(--brand);
		font-weight: 600;
	}
	.at {
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--text2);
	}
</style>
