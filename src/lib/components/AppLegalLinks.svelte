<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { isNativeApp } from '$lib/helpers/is-native-app';

	/** The iOS app has no footer, so these live in Profile there. On the web the footer has them. */
	let inApp = $state(false);
	onMount(() => (inApp = isNativeApp()));
</script>

{#if inApp}
	<p class="mt-4 text-xs text-text-200">
		<a href={resolve('/privacy')} class="underline hover:text-text-300">Privacy policy</a>
		·
		<a
			href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
			class="underline hover:text-text-300"
			target="_blank"
			rel="noopener noreferrer">Terms of use</a
		>
		·
		<a href={resolve('/support')} class="underline hover:text-text-300">Support</a>
	</p>
{/if}
