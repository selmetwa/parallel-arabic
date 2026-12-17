<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import { saveVarietyHint } from '$lib/helpers/variety-hint';
	import { formatDialectName } from '$lib/utils/seo';

	type Props = {
		/** The page's dialect. Onboarding starts on it after signup. */
		dialect?: string;
		/** Which kind of page this is, for analytics. */
		source: 'phrase' | 'word' | 'how-to-say';
		/** The phrase, word or group slug, for analytics. */
		slug: string;
	};

	let { dialect, source, slug }: Props = $props();

	const dialectName = $derived(dialect ? formatDialectName(dialect) : 'the Arabic dialect you need');

	function handleClick() {
		// An empty variety makes onboarding pick the dialect's default one.
		if (dialect) saveVarietyHint(dialect, '');
		trackEvent('seo_cta_clicked', { source, slug, dialect: dialect ?? null, target: 'signup' });
	}

	// Dialect landing pages convert far better than word pages; this measures
	// whether sending visitors there beats sending them straight to signup.
	function handleLandingClick() {
		trackEvent('seo_cta_clicked', { source, slug, dialect: dialect ?? null, target: 'landing' });
	}
</script>

<!-- Search visitors only: signed-in learners already have the app. -->
{#if !page.data.user}
	<aside
		class="mb-8 flex flex-col items-start gap-4 rounded-xl border-2 border-tile-600 bg-tile-300 p-5 sm:flex-row sm:items-center sm:justify-between"
	>
		<div>
			<p class="text-lg font-bold text-text-300">Learn to speak {dialectName}</p>
			<p class="text-text-200">
				Daily lessons, stories and speaking practice, built around the phrases people really use.
			</p>
			{#if dialect}
				<a
					href={resolve('/[dialect=dialect]', { dialect })}
					onclick={handleLandingClick}
					class="mt-1 inline-block text-sm text-text-200 underline hover:text-text-300"
				>
					See how the {dialectName} course works
				</a>
			{/if}
		</div>
		<a
			href={resolve('/signup')}
			onclick={handleClick}
			class="shrink-0 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white transition-colors hover:bg-blue-700"
		>
			Start learning
		</a>
	</aside>
{/if}
