<script lang="ts">
	import type { Gender } from '$lib/neighborhood/chapters';
	import { LIFELINES, type Lifeline } from '$lib/neighborhood/lifelines';

	interface Props {
		disabled?: boolean;
		gender?: Gender;
		onPick: (lifeline: Lifeline) => void;
	}

	let { disabled = false, gender = null, onPick }: Props = $props();
</script>

<div class="bar" role="group" aria-label="Stuck? Say one of these">
	{#each LIFELINES as l (l.id)}
		<button type="button" {disabled} onclick={() => onPick(l)} title={l.english}>
			<span lang="ar" dir="rtl">{(gender === 'f' && l.fem?.arabic) || l.arabic}</span>
			<span class="en">{l.english}</span>
		</button>
	{/each}
</div>

<style>
	.bar {
		display: flex;
		gap: 0.3rem;
		overflow-x: auto;
		padding-bottom: 0.1rem;
	}
	button {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.2rem 0.5rem;
		font-size: 0.85rem;
		color: inherit;
		background: #1f1813;
		border: 1px dashed #8a6440;
		border-radius: 4px;
	}
	button:disabled {
		opacity: 0.5;
	}
	.en {
		font-size: 0.65rem;
		opacity: 0.7;
	}
</style>
