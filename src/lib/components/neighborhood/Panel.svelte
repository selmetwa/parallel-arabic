<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		titleArabic?: string;
		subtitle?: string;
		/** Buttons on the right of the header. */
		actions?: Snippet;
		children: Snippet;
	}

	let { title, titleArabic, subtitle, actions, children }: Props = $props();
</script>

<div class="panel" role="dialog" aria-modal="true" aria-label={title}>
	<header>
		<div>
			<p class="name">
				{title}
				{#if titleArabic}<span class="ar" lang="ar" dir="rtl">{titleArabic}</span>{/if}
			</p>
			{#if subtitle}<p class="role">{subtitle}</p>{/if}
		</div>
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	</header>
	{@render children()}
</div>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		max-height: 100%;
		overflow-y: auto;
		padding: 0.9rem;
		color: #f2eadb;
		background: #2a211b;
		/* A game dialogue frame: light rim, dark outline. */
		border: 4px solid #f2eadb;
		border-radius: 8px;
		box-shadow:
			0 0 0 4px #1a1410,
			inset 0 0 0 3px #8a5a33,
			0 10px 30px rgba(0, 0, 0, 0.55);
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.5rem;
	}
	.name {
		font-weight: 700;
		font-size: 1.05rem;
	}
	.ar {
		font-weight: 400;
		opacity: 0.8;
		margin-inline-start: 0.35rem;
	}
	.role {
		font-size: 0.75rem;
		opacity: 0.7;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.actions {
		display: flex;
		gap: 0.35rem;
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	/* Shared by everything shown in a panel. */
	.panel :global(.nb-btn) {
		padding: 0.25rem 0.5rem;
		font-size: 0.8rem;
		color: inherit;
		background: #3a2e25;
		border: 2px solid #5e3b20;
		border-radius: 4px;
	}
	.panel :global(.nb-btn.on) {
		background: #8a5a33;
	}
	.panel :global(.nb-btn:disabled) {
		opacity: 0.5;
	}
	.panel :global(.nb-primary) {
		padding: 0.55rem 1rem;
		font-weight: 700;
		color: #2a1f1a;
		background: #e6b53c;
		border: none;
		border-radius: 4px;
	}
	.panel :global(.nb-primary:disabled) {
		opacity: 0.5;
	}
	.panel :global(.nb-lines) {
		flex: 1;
		min-height: 6rem;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.panel :global(.nb-line) {
		max-width: 88%;
		padding: 0.5rem 0.7rem;
		border-radius: 6px;
		text-align: start;
	}
	.panel :global(.nb-line.npc) {
		align-self: flex-start;
		color: #2a1f1a;
		background: #f2eadb;
	}
	.panel :global(.nb-line.you) {
		align-self: flex-end;
		background: #3d6fb0;
	}
	.panel :global(.nb-arabic) {
		font-size: 1.35rem;
		line-height: 1.7;
	}
	.panel :global(.nb-translit) {
		font-size: 0.85rem;
		opacity: 0.8;
	}
	.panel :global(.nb-english) {
		font-size: 0.85rem;
		font-style: italic;
		opacity: 0.75;
	}
	.panel :global(.nb-replies) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.4rem;
	}
	.panel :global(.nb-reply) {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		text-align: start;
		padding: 0.45rem 0.6rem;
		color: inherit;
		background: #3a2e25;
		border: 2px solid #5e3b20;
		border-radius: 4px;
	}
	.panel :global(.nb-reply:hover:not(:disabled)),
	.panel :global(.nb-reply:focus-visible),
	.panel :global(.nb-reply.hint) {
		border-color: #e6b53c;
	}
	.panel :global(.nb-reply.wrong) {
		border-color: #c2453a;
	}
	.panel :global(.nb-reply:disabled) {
		opacity: 0.5;
	}
	.panel :global(.nb-reply-text) {
		display: flex;
		flex-direction: column;
		flex: 1;
	}
	.panel :global(.nb-reply .nb-arabic) {
		font-size: 1.15rem;
	}
	.panel :global(kbd) {
		font-family: inherit;
		font-size: 0.7rem;
		padding: 0.05rem 0.35rem;
		border: 1px solid currentColor;
		border-radius: 3px;
		opacity: 0.7;
	}
	.panel :global(.nb-goals) {
		padding: 0.5rem 0.65rem;
		font-size: 0.85rem;
		background: #3a2e25;
		border-radius: 4px;
	}
	.panel :global(.nb-goals-title) {
		font-weight: 700;
		color: #e6b53c;
	}
	.panel :global(.nb-goals li.done) {
		opacity: 0.6;
		text-decoration: line-through;
	}
	.panel :global(.nb-problem) {
		font-size: 0.85rem;
		color: #ffb4a8;
	}
	.panel :global(.nb-note) {
		font-size: 0.75rem;
		opacity: 0.7;
		text-align: center;
	}
</style>
