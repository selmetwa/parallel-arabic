<script lang="ts">
	import { fade } from 'svelte/transition';

	/** One-time note shown on the first lesson right after someone starts a trial or subscribes. */
	let { title, detail, onDismiss }: { title: string; detail: string; onDismiss: () => void } = $props();
</script>

<div class="welcome" role="status" out:fade={{ duration: 150 }}>
	<span class="check" aria-hidden="true">
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
			<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
		</svg>
	</span>
	<div class="text">
		<strong>{title}</strong>
		{#if detail}<span>{detail}</span>{/if}
	</div>
	<button type="button" class="dismiss" aria-label="Dismiss" onclick={onDismiss}>
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
			<path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
		</svg>
	</button>
</div>

<style>
	.welcome {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.85rem 1rem;
		border: 2px solid #7fbf8e;
		border-radius: 1rem;
		background: color-mix(in srgb, #22c55e 12%, var(--tile3));
		color: var(--text1);
		text-align: left;
	}
	.check {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.9rem;
		height: 1.9rem;
		flex-shrink: 0;
		border-radius: 50%;
		background: #2f8a44;
		color: #fff;
	}
	.check svg {
		width: 1rem;
		height: 1rem;
	}
	.text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}
	.text strong {
		font-size: 0.95rem;
		line-height: 1.3;
	}
	.text span {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.dismiss {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		flex-shrink: 0;
		color: var(--text2);
		cursor: pointer;
	}
	.dismiss svg {
		width: 1rem;
		height: 1rem;
	}
</style>
