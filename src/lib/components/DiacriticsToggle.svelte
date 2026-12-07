<script lang="ts">
	import { tashkeel, setShowTashkeel } from '$lib/stores/tashkeel.svelte';

	let { class: className = '' }: { class?: string } = $props();
</script>

<button
	type="button"
	onclick={() => setShowTashkeel(!tashkeel.show)}
	aria-pressed={tashkeel.show}
	class="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors {tashkeel.show
		? 'bg-tile-500 border-tile-600 text-text-300'
		: 'border-tile-500 text-text-200 hover:bg-tile-400'} {className}"
>
	<span class="font-arabic text-base leading-none" aria-hidden="true">حَ</span>
	{tashkeel.show ? 'Disable diacritics' : 'Enable diacritics'}
</button>
