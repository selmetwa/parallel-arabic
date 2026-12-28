<script lang="ts" module>
	declare global {
		interface Window {
			adsbygoogle?: unknown[];
		}
	}

	let scriptAdded = false;

	// One AdSense script for the whole visit, added the first time an ad shows.
	// Pushes made before it loads wait in the adsbygoogle queue.
	function addScript(client: string) {
		if (scriptAdded) return;
		scriptAdded = true;
		const script = document.createElement('script');
		script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
		script.async = true;
		script.crossOrigin = 'anonymous';
		document.head.appendChild(script);
	}
</script>

<script lang="ts">
	// A single responsive AdSense unit for the public reference pages.
	// Shows nothing to subscribers, inside the native app (ads in a WebView
	// break AdSense policy), or when PUBLIC_ADSENSE_SLOT isn't set.
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { page } from '$app/state';
	import { isNativeApp } from '$lib/helpers/is-native-app';

	// Publisher ID is public; the slot comes from env so ads stay off until it's set.
	const client = 'ca-pub-9605402669395066';
	const slot = env.PUBLIC_ADSENSE_SLOT;

	// Decided after mount: the native-app check needs `window`.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	const show = $derived(
		mounted && !!slot && !page.data.isSubscribed && !isNativeApp()
	);

	// Svelte actions receive the node; AdSense finds the empty <ins> itself.
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	function fill(_node: HTMLElement) {
		addScript(client);
		(window.adsbygoogle ??= []).push({});
	}
</script>

{#if show}
	<aside class="my-10" aria-label="Advertisement">
		<p class="mb-1 text-center text-[10px] uppercase tracking-[0.1em] text-text-200">Advertisement</p>
		<!-- Moving between word pages reuses this component, so each page gets a fresh unit. -->
		{#key page.url.pathname}
			<ins
				class="adsbygoogle block min-h-[250px]"
				data-ad-client={client}
				data-ad-slot={slot}
				data-ad-format="auto"
				data-full-width-responsive="true"
				use:fill
			></ins>
		{/key}
	</aside>
{/if}
