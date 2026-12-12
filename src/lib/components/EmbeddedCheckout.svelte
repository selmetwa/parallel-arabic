<script lang="ts">
	import { onMount } from 'svelte';
	import { loadStripe, type StripeEmbeddedCheckout } from '@stripe/stripe-js';
	import { PUBLIC_STRIPE_PUBLISHABLE_KEY } from '$env/static/public';

	/** Stripe's payment form, mounted in place. Stripe redirects to /pricing/subscribed when they finish. */
	let { clientSecret }: { clientSecret: string } = $props();

	let container: HTMLDivElement;
	let failed = $state(false);

	onMount(() => {
		let checkout: StripeEmbeddedCheckout | null = null;
		let cancelled = false;

		(async () => {
			try {
				const stripe = await loadStripe(PUBLIC_STRIPE_PUBLISHABLE_KEY);
				if (!stripe || cancelled) return;
				checkout = await stripe.initEmbeddedCheckout({ clientSecret });
				if (cancelled) {
					checkout.destroy();
					return;
				}
				checkout.mount(container);
			} catch (err) {
				console.error('Embedded checkout failed to load:', err);
				failed = true;
			}
		})();

		// Stripe allows one embedded checkout per page; free it when they go back.
		return () => {
			cancelled = true;
			checkout?.destroy();
		};
	});
</script>

{#if failed}
	<p class="text-center text-sm text-red-500">
		Checkout couldn't load. Refresh the page and try again.
	</p>
{/if}
<div bind:this={container} class="min-h-[420px]"></div>
