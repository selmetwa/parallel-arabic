<script lang="ts">
	import type { ChatLine } from '$lib/guided/runner';

	/** A spoken role-play, written out: what the partner said and what we heard the learner say. */
	interface Props {
		lines: ChatLine[];
		partner: string;
		showTashkeel?: boolean;
		showTransliteration?: boolean;
	}
	let { lines, partner, showTashkeel = true, showTransliteration = true }: Props = $props();
</script>

<ol aria-label="Your conversation">
	{#each lines as line, i (i)}
		<li class:you={line.role === 'user'}>
			<span class="who">{line.role === 'user' ? 'You' : partner}</span>
			<p class="ar" dir="rtl" lang="ar">{(showTashkeel && line.arabicTashkeel) || line.arabic}</p>
			{#if showTransliteration && line.transliteration}<p class="small">{line.transliteration}</p>{/if}
			{#if line.english}<p class="small">{line.english}</p>{/if}
		</li>
	{/each}
</ol>

<style>
	ol {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		width: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		gap: 0.15rem;
		align-self: flex-start;
		max-width: 88%;
		padding: 0.6rem 0.9rem;
		border: 2px solid var(--tile4);
		border-radius: 1rem;
		background: var(--tile3);
		text-align: start;
	}
	li.you {
		align-self: flex-end;
		border-color: color-mix(in srgb, var(--go) 45%, var(--tile4));
		background: color-mix(in srgb, var(--go) 12%, var(--tile2));
	}
	.who {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
	.ar {
		font-size: 1.35rem;
		line-height: 1.6;
		color: var(--text1);
	}
	.small {
		font-size: 0.85rem;
		color: var(--text2);
	}
</style>
