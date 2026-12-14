<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/Button.svelte';
	import { isNativeApp } from '$lib/helpers/is-native-app';
	import { PLANS } from '$lib/constants/pricing';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let isNative = $state(false);
	let submitting = $state(false);
	onMount(() => (isNative = isNativeApp()));
</script>

<svelte:head>
	<title>Your Parallel Arabic offer</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="min-h-screen bg-tile-300 px-4 pb-20 pt-14 sm:px-8 sm:pt-20">
	<div class="mx-auto max-w-md rounded-2xl border-2 border-tile-600 bg-tile-400 p-6 text-center shadow-lg sm:p-8">
		{#if !data.offer}
			<h1 class="text-2xl font-bold text-text-300">This offer has ended</h1>
			<p class="mt-3 text-text-200">You can still subscribe at the regular price.</p>
			<a href={resolve('/pricing')} class="mt-6 inline-block font-semibold text-text-300 underline">
				See plans
			</a>
		{:else if data.alreadySubscribed}
			<h1 class="text-2xl font-bold text-text-300">You're already Premium</h1>
			<p class="mt-3 text-text-200">This offer is for new subscribers. Thanks for being one already.</p>
			<a href={resolve('/profile')} class="mt-6 inline-block font-semibold text-text-300 underline">
				Go to your profile
			</a>
		{:else}
			<p class="text-sm font-bold uppercase tracking-wide text-emerald-700">
				{data.offer.percentOff}% off · until {data.offer.deadlineLabel}
			</p>
			<h1 class="mt-2 text-3xl font-bold text-text-300">A year of Premium for {data.offer.firstYearPrice}</h1>
			<p class="mt-2 text-text-200">
				<s>{PLANS.annual.price.replace('/year', '')}</s>
				{data.offer.firstYearPrice} for your first year, then {PLANS.annual.price}. Cancel any time.
			</p>

			<ul class="mt-6 space-y-2 text-left text-text-300">
				<li>✓ Every dialect: Egyptian, Levantine, Gulf, Iraqi, Moroccan and more</li>
				<li>✓ A speaking course from A1 to C2, one lesson a day</li>
				<li>✓ Stories, games and review that bring words back before you forget them</li>
				<li>✓ A tutor that listens and corrects you</li>
			</ul>

			{#if isNative}
				<p class="mt-6 text-sm text-text-200">
					This offer is only available on the website. Open parallel-arabic.com/pricing/offer in your
					browser to claim it.
				</p>
			{:else}
				<form
					method="POST"
					action="?/claim"
					class="mt-6"
					use:enhance={() => {
						submitting = true;
						return async ({ update }) => {
							await update();
							submitting = false;
						};
					}}
				>
					<Button type="submit" className="w-full !py-3 !text-lg !rounded-2xl" disabled={submitting}>
						{submitting ? 'Loading…' : `Get ${data.offer.percentOff}% off`}
					</Button>
				</form>
				{#if form?.error}
					<p class="mt-3 text-sm text-red-600">{form.error}</p>
				{/if}
				<p class="mt-3 text-xs text-text-200">
					Payments are handled securely by Stripe. Renews at {PLANS.annual.price} unless you cancel.
				</p>
			{/if}
		{/if}
	</div>
</div>
