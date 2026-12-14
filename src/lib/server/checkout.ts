import { env } from '$env/dynamic/private';
import { StripeService } from '$lib/services/stripe.service';
import { supabase } from '$lib/supabaseClient';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { getPostHogClient } from '$lib/server/posthog';
import type { OfferId, PlanId } from '$lib/constants/pricing';

export type CheckoutSessionResult =
	| { ok: true; clientSecret: string; withTrial: boolean }
	/** Somewhere else handles this (a paused subscription is resumed from the profile). */
	| { ok: false; redirect: string }
	| { ok: false; status: number; error: string };

/**
 * Creates the embedded Stripe Checkout session for a signed-in user. Shared by the
 * `?/subscribe` form action (which then redirects to /pricing/checkout) and
 * /api/checkout-session (which mounts the form in place).
 *
 * A missing plan is treated as monthly: a legacy post from a page cached before the
 * annual plan.
 */
export async function createCheckoutSession(
	supabaseAuthId: string,
	plan: PlanId | null,
	/** A claimable offer (see activeOffer). It sets the plan and skips the trial. */
	offer?: { id: OfferId; coupon: string; plan: PlanId }
): Promise<CheckoutSessionResult> {
	if (offer) plan = offer.plan;
	// Read at runtime so a missing var fails this request, not the build.
	const priceId = plan === 'annual' ? env.STRIPE_ANNUAL_PRICE_ID : env.STRIPE_MONTHLY_PRICE_ID;
	if (!priceId) {
		console.error('❌ Missing Stripe price env var for plan:', plan ?? 'monthly');
		return { ok: false, status: 500, error: 'This plan is not available right now' };
	}

	// A card is collected either way. The trial only decides whether the first
	// charge happens today or in 7 days, and it is offered once per account.
	const { data: dbUser } = await supabase
		.from('user')
		.select('id, email, is_subscriber, subscription_end_date, has_used_trial, subscriber_id')
		.eq('supabase_auth_id', supabaseAuthId)
		.single();

	if (!dbUser) {
		return { ok: false, status: 400, error: 'Could not find your account' };
	}

	// A paused subscription is resumed from the profile, not replaced by a second one.
	if (dbUser.subscriber_id?.startsWith('sub_')) {
		const existing = await StripeService.getSubscription(dbUser.subscriber_id);
		if (existing?.pause_collection && existing.status === 'active') {
			return { ok: false, redirect: '/profile#subscription' };
		}
	}

	// The discount replaces the trial: a trial would only delay the discounted charge.
	const withTrial = !offer && !dbUser.has_used_trial && !checkUserSubscription(dbUser);

	let stripeSession;
	try {
		stripeSession = await StripeService.subscribe(priceId, {
			userId: dbUser.id,
			email: dbUser.email,
			withTrial,
			couponId: offer?.coupon
		});
	} catch (error) {
		console.error('❌ Stripe subscription error:', error);
		return { ok: false, status: 500, error: 'Failed to create subscription' };
	}

	if (!stripeSession?.client_secret) {
		console.log('❌ No client secret received from Stripe');
		return { ok: false, redirect: '/pricing/error' };
	}

	const posthog = getPostHogClient();
	if (posthog) {
		posthog.capture({
			distinctId: String(dbUser.id),
			event: 'checkout_started',
			properties: { plan: plan ?? 'monthly', with_trial: withTrial, offer: offer?.id ?? null }
		});
		await posthog.flush().catch(() => {});
	}

	return { ok: true, clientSecret: stripeSession.client_secret, withTrial };
}
