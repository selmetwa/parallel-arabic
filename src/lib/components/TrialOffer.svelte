<script lang="ts">
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import SubscribeButton from '$lib/components/SubscribeButton.svelte';
	import EmbeddedCheckout from '$lib/components/EmbeddedCheckout.svelte';
	import type { PlanId } from '$lib/constants/pricing';
	import { guidedEnabledFor } from '$lib/constants/feature-flags';
	import { GUIDED_LESSONS, guidedFirst } from '$lib/constants/lesson-tracks';
	import { welcomeLessonHref } from '$lib/helpers/first-lesson';
	import TestimonialWall from '$lib/components/TestimonialWall.svelte';
	import IncludedFeatures from '$lib/components/IncludedFeatures.svelte';
	import { EGYPTIAN_TESTIMONIAL, TESTIMONIALS } from '$lib/constants/testimonials';
	import { isNativeApp } from '$lib/helpers/is-native-app';
	import { RevenueCatService } from '$lib/services/revenuecat.service';
	import { CEFR_LEVEL_INFO, type CefrLevel } from '$lib/constants/cefr-levels';
	import { describeGoal } from '$lib/constants/daily-goal';
	import { NOTHING_TRIED, type TryProgress } from '$lib/constants/onboarding-try';
	import type { ChallengeId } from '$lib/constants/onboarding-questions';

	type Props = {
		/** e.g. "Egyptian Arabic"; falls back to generic copy when empty. */
		dialectName?: string;
		/** From onboarding, where the page data still has the answers from before. */
		dialect?: string;
		/** Renders "Continue with the free plan". Left out for the hard paywall. */
		onSkip?: () => void;
		onLogout?: () => void;
		/** From onboarding: lets the offer recap what they've already done. */
		tried?: TryProgress;
		proficiencyLevel?: CefrLevel | '';
		goalLevel?: CefrLevel | '';
		/** Lead the quotes with the Egyptian Arabic one. */
		egyptianQuote?: boolean;
		/** From onboarding: the benefit matching their first challenge goes first. */
		challenges?: ChallengeId[];
		/** Where the offer is shown; recorded when checkout starts. */
		source?: string;
		/** Offer only the annual plan. */
		annualOnly?: boolean;
	};

	let {
		dialectName = '',
		dialect = '',
		onSkip,
		onLogout,
		tried = NOTHING_TRIED,
		proficiencyLevel = '',
		goalLevel = '',
		egyptianQuote = false,
		challenges = [],
		source = 'trial_offer',
		annualOnly = false
	}: Props = $props();

	// Web: Stripe's form opens here, in place, instead of on /pricing/checkout.
	let clientSecret = $state<string | null>(null);
	let checkoutError = $state('');

	async function startCheckout(plan: PlanId) {
		checkoutError = '';
		try {
			const res = await fetch('/api/checkout-session', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ plan })
			});
			const data = await res.json().catch(() => ({}));
			// A paused subscription is resumed from the profile; a Stripe failure goes to /pricing/error.
			if (data.redirect) {
				window.location.assign(data.redirect);
				return;
			}
			if (!res.ok || !data.clientSecret) throw new Error(data.error || 'Checkout failed');
			clientSecret = data.clientSecret;
		} catch (err) {
			console.error('Could not start checkout:', err);
			checkoutError = "Checkout couldn't start. Please try again.";
		}
	}

	const quotes = $derived(egyptianQuote ? [EGYPTIAN_TESTIMONIAL, ...TESTIMONIALS] : TESTIMONIALS);

	const hasRecap = $derived(
		tried.read || tried.spoke || tried.traced || tried.played || !!tried.goal || !!goalLevel
	);
	/** "You read, said and wrote your first Egyptian Arabic", from what they did in onboarding. */
	const didSummary = $derived.by(() => {
		const verbs = [tried.read && 'read', tried.spoke && 'said', tried.traced && 'wrote'].filter(
			(v): v is string => !!v
		);
		const what = `your first ${dialectName || 'Arabic'}`;
		if (verbs.length === 0) return tried.played ? 'You built your first Arabic sentences' : '';
		const list = verbs.length === 1 ? verbs[0] : `${verbs.slice(0, -1).join(', ')} and ${verbs.at(-1)}`;
		return `You ${list} ${what}${tried.played ? ', then built it yourself' : ''}`;
	});
	// Speaking and the scramble both award XP, and XP starts the streak.
	const streakStarted = $derived(tried.spoke || tried.played);

	/** Which benefit below answers each challenge, by index. */
	const BENEFIT_FOR: Partial<Record<ChallengeId, number>> = {
		speaking: 0,
		where_to_start: 1,
		vocabulary: 2,
		listening: 3,
		grammar: 4
	};

	/** Leads the list where their dialect has voice-led lessons: it's what they just tried. */
	const voiceLed = $derived.by(() => {
		const d = dialect || page.data.targetDialect;
		if (!guidedEnabledFor(page.data.user?.email) || !guidedFirst(d, proficiencyLevel || page.data.proficiencyLevel)) return '';
		return `${GUIDED_LESSONS[d].count} voice-led speaking lessons: your tutor leads, you talk`;
	});

	const benefits = $derived.by(() => {
		const list = [
			`Speak ${dialectName || 'Arabic'} with live corrections`,
			proficiencyLevel && goalLevel && proficiencyLevel !== goalLevel
				? `A path from ${proficiencyLevel} to ${goalLevel}, one lesson a day`
				: 'A step-by-step path from A1 to C2, one lesson a day',
			"Words that come back right before you'd forget them",
			`Graded stories in ${dialectName || 'Arabic'}, with audio and tap-to-translate`,
			'Games, verb drills and pronunciation practice'
		];
		const lead = challenges.map((c) => BENEFIT_FOR[c]).find((i) => i !== undefined);
		const ordered = lead ? [list[lead], ...list.filter((_, i) => i !== lead)] : list;
		return voiceLed ? [voiceLed, ...ordered] : ordered;
	});

	// Someone who already used their trial (or let it lapse) can only subscribe.
	// Web reads the Stripe flag; the app asks Apple, since a Stripe trial can't
	// be advertised there. Both stay false until mount, so nothing flashes.
	let isNative = $state<boolean | null>(null);
	let appleTrial = $state(false);
	let trialEligible = $derived(
		isNative === false ? page.data.trialEligible === true : isNative === true && appleTrial
	);

	// iOS: after the Apple purchase, straight into their first lesson (web gets there via /pricing/subscribed).
	let afterPurchaseHref = $derived(
		welcomeLessonHref(
			dialect || page.data.targetDialect,
			proficiencyLevel || page.data.proficiencyLevel,
			appleTrial ? 'trial' : 'subscribed',
			page.data.user?.email
		)
	);

	onMount(() => {
		isNative = isNativeApp();
		const userId = page.data.purchasesUserId;
		if (isNative && userId) {
			RevenueCatService.getPlans(userId).then((plans) => {
				appleTrial =
					annualOnly && plans?.annual
						? !!plans.annual.trialDays
						: !!(plans?.monthly.trialDays || plans?.annual?.trialDays);
			});
		}
	});
</script>

{#snippet recapList()}
	{#if hasRecap}
		<ul class="recap">
			{#if didSummary}
				<li>
					<span class="tick" aria-hidden="true"></span>
					{didSummary}
				</li>
			{/if}
			{#if goalLevel}
				<li>
					<span class="tick tick--goal" aria-hidden="true"></span>
					Goal: {goalLevel}, "{CEFR_LEVEL_INFO[goalLevel].goal.replace(/^I want to /, '')}"
				</li>
			{/if}
			{#if tried.goal}
				<li>
					<span class="tick tick--goal" aria-hidden="true"></span>
					Every day: {describeGoal(tried.goal)}
				</li>
			{/if}
			{#if streakStarted}
				<li>
					<span class="tick tick--streak" aria-hidden="true"></span>
					Day 1 of your streak
				</li>
			{/if}
		</ul>
	{/if}
{/snippet}

{#snippet trialTimeline()}
	{#if trialEligible}
		<ol class="timeline" aria-label="How the free trial works">
			<li><strong>Today</strong><span>Full access</span></li>
			<li><strong>Day 7</strong><span>Your plan starts</span></li>
			<li><strong>Any time</strong><span>Cancel, no charge before day 7</span></li>
		</ol>
	{/if}
{/snippet}

<!-- Stacked on phones; from 1024px the offer (or Stripe's form) sits left and what learners say sits right. -->
<div class="offer" class:is-checkout={!!clientSecret} in:fly={{ y: 30, duration: 500, easing: cubicOut }}>
	{#if clientSecret}
	<div class="main">
		<button class="back-link" onclick={() => (clientSecret = null)}>← Back</button>
		{@render recapList()}
		<h2 class="screen-title">{trialEligible ? 'Start your free week' : 'Complete your subscription'}</h2>
		{#if trialEligible}
			<p class="price-line"><strong>$0 today</strong> · cancel any time before day 7</p>
		{/if}
		{@render trialTimeline()}
		<div class="checkout-box">
			<EmbeddedCheckout {clientSecret} />
		</div>
	</div>
	{:else}
	<div class="main">
		{@render recapList()}

		{#if trialEligible}
			<h2 class="screen-title">
				{hasRecap ? 'Keep going, free for 7 days' : 'Unlock everything free for 7 days'}
			</h2>
			{#if isNative === false}
				<p class="price-line"><strong>$0 today</strong> · cancel any time before day 7</p>
			{/if}
		{:else}
			<h2 class="screen-title">
				{hasRecap ? 'Keep going with full access' : 'Subscribe to unlock everything'}
			</h2>
		{/if}

		<ul class="benefits">
			{#each benefits as benefit (benefit)}
				<li>{benefit}</li>
			{/each}
		</ul>

		<div class="included">
			<!-- On desktop, checkout stays in reach while they browse. -->
			<IncludedFeatures>
				{#snippet bar()}
					<SubscribeButton
						className="!py-3 !text-lg w-full !rounded-2xl"
						{source}
						{annualOnly}
						onCheckout={startCheckout}
						{afterPurchaseHref}
					/>
				{/snippet}
			</IncludedFeatures>
		</div>

		{@render trialTimeline()}

		<SubscribeButton
			className="!py-3 !text-lg w-full !rounded-2xl"
			{source}
			{annualOnly}
			onCheckout={startCheckout}
			{afterPurchaseHref}
		/>
		{#if checkoutError}
			<p class="mt-2 text-center text-sm text-red-500">{checkoutError}</p>
		{/if}

		{#if onSkip}
			<button class="skip-link mt-4" onclick={onSkip}>Continue with the free plan</button>
		{/if}
		{#if onLogout}
			<button class="skip-link mt-4" onclick={onLogout}>Log out</button>
		{/if}
	</div>
	{/if}

	<div class="proof">
		<TestimonialWall {quotes} />
	</div>
</div>

<style>
	.offer {
		max-width: 28rem;
		margin: 0 auto;
		text-align: center;
	}

	.price-line {
		margin: -0.25rem 0 1rem;
		font-size: 0.95rem;
		color: var(--text2);
	}
	.price-line strong {
		font-size: 1.15rem;
		color: var(--text1);
	}

	/* Stripe draws a white form, so the card is white too; the border and shadow tie it to the app. */
	.checkout-box {
		margin-top: 0.25rem;
		border: 2px solid var(--tile5);
		border-radius: 1.25rem;
		background: #fff;
		padding: 0.5rem;
		text-align: left;
		box-shadow: 0 18px 40px -24px rgb(0 0 0 / 0.45);
	}

	.back-link {
		display: block;
		margin-bottom: 1rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition: color 0.2s ease;
	}
	.back-link:hover {
		color: var(--text1);
	}

	.included {
		margin: -0.6rem 0 1.25rem;
		text-align: left;
	}

	.proof {
		margin-top: 1.5rem;
	}

	@media (min-width: 1024px) {
		.offer {
			max-width: none;
			display: grid;
			grid-template-columns: minmax(0, 22rem) minmax(0, 1fr);
			gap: 3rem;
			align-items: start;
			text-align: left;
		}

		.proof {
			margin-top: 0;
		}

		/* Stripe's form needs more room than the offer column. */
		.offer.is-checkout {
			grid-template-columns: minmax(0, 27rem) minmax(0, 1fr);
		}
	}

	/* Phones and tablets: the form is centred, so the back link and recap are too. */
	.is-checkout .back-link {
		margin-left: auto;
		margin-right: auto;
	}
	@media (min-width: 1024px) {
		.is-checkout .back-link {
			margin-left: 0;
		}
	}

	.screen-title {
		font-size: 1.5rem;
		font-weight: 600;
		letter-spacing: -0.025em;
		line-height: 1.15;
		color: var(--text1);
		margin-bottom: 0.4rem;
		text-wrap: balance;
	}
	@media (min-width: 640px) {
		.screen-title {
			font-size: 1.85rem;
		}
	}

	.recap {
		display: inline-flex;
		flex-direction: column;
		gap: 0.35rem;
		margin-bottom: 1.25rem;
		text-align: left;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text2);
	}

	.recap li {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}

	/* Drawn ticks rather than emoji: a green check, a ring for the goal, an amber dot for the streak. */
	.tick {
		position: relative;
		width: 1.1rem;
		height: 1.1rem;
		flex-shrink: 0;
		border-radius: 50%;
		background: #22c55e;
	}
	.tick::after {
		content: '';
		position: absolute;
		left: 0.38rem;
		top: 0.2rem;
		width: 0.3rem;
		height: 0.55rem;
		border: solid #fff;
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
	}
	.tick--goal {
		background: transparent;
		border: 3px solid var(--brand);
	}
	.tick--streak {
		background: #f59e0b;
	}
	.tick--goal::after,
	.tick--streak::after {
		display: none;
	}

	.benefits {
		margin: 1.1rem 0 1.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		text-align: left;
	}

	.benefits li {
		position: relative;
		padding-left: 1.4rem;
		font-size: 1rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--text1);
	}
	.benefits li::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: 0.5rem;
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: var(--brand);
	}

	.timeline {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		margin-bottom: 1.25rem;
		border-top: 2px solid var(--tile5);
		padding-top: 0.75rem;
	}

	.timeline li {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		font-size: 0.78rem;
		color: var(--text2);
	}

	.timeline strong {
		font-size: 0.85rem;
		color: var(--text1);
	}

	.skip-link {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
		transition: color 0.2s ease;
	}
	.skip-link:hover {
		color: var(--text1);
	}
</style>
