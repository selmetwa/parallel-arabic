<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import TrialOffer from '$lib/components/TrialOffer.svelte';

	let { data } = $props();

	const DIALECT_NAMES: Record<string, string> = {
		'egyptian-arabic': 'Egyptian Arabic',
		levantine: 'Levantine Arabic',
		darija: 'Moroccan Arabic',
		fusha: 'Modern Standard Arabic',
		iraqi: 'Iraqi Arabic',
		khaleeji: 'Gulf Arabic',
		saudi: 'Saudi Arabic'
	};

	let dialectName = $derived(DIALECT_NAMES[page.data.targetDialect ?? ''] ?? '');

	// The app is still rendered underneath; keep a thumb scroll from reaching it.
	$effect(() => {
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prev;
		};
	});

	async function logout() {
		try {
			await fetch('/auth/logout', { method: 'POST', credentials: 'include' });
		} finally {
			await invalidateAll();
			await goto(resolve('/'), { invalidateAll: true });
		}
	}
</script>

<!-- Covers the app chrome: every link in it would only redirect back here. -->
<div class="paywall-bg fixed inset-0 z-50 overflow-y-auto overscroll-contain">
	<div class="flex min-h-full justify-center px-4 py-8 sm:px-8">
		<div class="my-auto w-full max-w-4xl">
			<TrialOffer {dialectName} onLogout={logout} egyptianQuote source="paywall_page" annualOnly={data.annualOnly} />
			<!-- Apple requires account deletion to be reachable in the app (5.1.1(v)). -->
			<p class="mt-2 text-center">
				<a href={resolve('/profile')} class="text-xs text-text-200 underline hover:text-text-300">
					Manage or delete account
				</a>
			</p>
		</div>
	</div>
</div>

<style>
	/* Same backdrop as the onboarding modal the user just came from. */
	.paywall-bg {
		background:
			radial-gradient(90% 70% at 15% 0%, hsl(var(--brand-hue) 45% 55% / 0.16), transparent 60%),
			radial-gradient(80% 60% at 100% 100%, hsl(145 45% 50% / 0.12), transparent 55%),
			var(--tile2);
	}
</style>
