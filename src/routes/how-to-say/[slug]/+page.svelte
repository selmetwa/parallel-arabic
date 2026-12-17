<script lang="ts">
	import type { PageData } from './$types';
	import PhraseHub from './PhraseHub.svelte';
	import WordGroup from './WordGroup.svelte';

	let { data }: { data: PageData } = $props();
</script>

{#if data.kind === 'phrase'}
	<PhraseHub {data} />
{:else}
	<WordGroup {data} />
{/if}
