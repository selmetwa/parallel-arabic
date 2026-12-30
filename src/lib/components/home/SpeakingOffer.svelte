<!-- Home: suggests the voice-led lessons to someone taking the regular ones, until they choose. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { trackEvent } from '$lib/analytics';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import { saveTrack } from '$lib/helpers/save-track';

	interface Props {
		dialect: string;
		offer: { title: string; href: string };
	}

	let { dialect, offer }: Props = $props();

	let dismissed = $state(false);
	const colors = $derived(dialectAccent(dialect));

	onMount(() => trackEvent('speaking_offer_shown', { dialect }));

	function accept() {
		trackEvent('speaking_offer_clicked', { dialect });
		saveTrack('speaking');
	}

	function dismiss() {
		trackEvent('speaking_offer_dismissed', { dialect });
		saveTrack('lessons');
		dismissed = true;
	}
</script>

{#if !dismissed}
	<section class="offer" style="--accent:{colors.accent}; --deep:{colors.deep};" aria-labelledby="speaking-offer-title">
		<h2 id="speaking-offer-title" class="title">New: voice-led speaking lessons</h2>
		<p class="body">
			Your tutor leads out loud and you just talk. Start with “{offer.title}”. Your place in the regular
			lessons is saved, and you can switch back any time.
		</p>
		<div class="actions">
			<a href={resolve(offer.href as Pathname)} class="try" onclick={accept}>Try it</a>
			<button type="button" class="later" onclick={dismiss}>Not now</button>
		</div>
	</section>
{/if}

<style>
	.offer {
		border-radius: 1.1rem;
		border: 1px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--tile3));
		padding: 1rem 1.1rem;
	}
	.title {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--text1);
	}
	.body {
		margin-top: 0.25rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-top: 0.8rem;
	}
	.try,
	.later {
		min-height: 2.75rem;
		font-size: 0.92rem;
		font-weight: 700;
	}
	.try {
		display: inline-flex;
		align-items: center;
		border: 2px solid var(--deep);
		border-radius: 100px;
		padding: 0 1.3rem;
		color: var(--text1);
		text-decoration: none;
	}
	.later {
		background: none;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.try:focus-visible,
	.later:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
