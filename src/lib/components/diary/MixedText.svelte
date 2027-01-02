<script lang="ts">
	import { parseEntry, writtenInArabic } from '$lib/helpers/diary-text';

	/** Diary text with English runs in [brackets]; each run shows as a left-to-right chip. */
	let { text, class: className = '' }: { text: string; class?: string } = $props();

	const segments = $derived(parseEntry(text));
	const dir = $derived(writtenInArabic(text) ? 'rtl' : 'ltr');
</script>

<span class={['mixed', className]} {dir}
	>{#each segments as s, i (i)}{#if s.kind === 'english'}<bdi class="chip" dir="ltr">{s.text}</bdi
			>{:else}{s.text}{/if}{/each}</span
>

<style>
	.mixed {
		white-space: pre-wrap;
	}
	.chip {
		display: inline-block;
		margin: 0 0.1em;
		padding: 0 0.45em;
		border-radius: 0.45em;
		border: 1px solid rgba(14, 165, 233, 0.45);
		background: rgba(14, 165, 233, 0.14);
		font-size: 0.85em;
		font-weight: 600;
		line-height: 1.6;
		unicode-bidi: isolate;
	}
</style>
