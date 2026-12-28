/**
 * Free-trial state on the user row: trial_started_at and trial_ends_at (ms).
 *
 * trial_ends_at is set only while the learner is on a trial, on either store;
 * it is cleared when the trial converts or the subscription ends.
 * trial_started_at stays, as a record of when the trial began.
 * See docs/plans/2026-12-25-trial-activation.md.
 */

type TrialColumns = { trial_started_at?: number; trial_ends_at: number | null };

/** From a Stripe subscription (Stripe times are in seconds). */
export function stripeTrialColumns(subscription: {
	status: string;
	trial_start?: number | null;
	trial_end?: number | null;
}): TrialColumns {
	if (subscription.status !== 'trialing' || !subscription.trial_end) return { trial_ends_at: null };
	return {
		...(subscription.trial_start && { trial_started_at: subscription.trial_start * 1000 }),
		trial_ends_at: subscription.trial_end * 1000
	};
}

/** From a RevenueCat purchase event (INITIAL_PURCHASE, RENEWAL, PRODUCT_CHANGE...). */
export function appleTrialColumns(event: {
	type: string;
	period_type?: string | null;
	purchased_at_ms?: number | null;
	expiration_at_ms?: number | null;
}): TrialColumns {
	if (event.period_type !== 'TRIAL' || !event.expiration_at_ms) return { trial_ends_at: null };
	return {
		// A product change during the trial keeps the original start.
		...(event.type === 'INITIAL_PURCHASE' && event.purchased_at_ms && { trial_started_at: event.purchased_at_ms }),
		trial_ends_at: event.expiration_at_ms
	};
}

/** A Stripe customer.subscription.updated event where the trial just turned into a paid subscription. */
export function isStripeTrialConversion(
	subscription: { status: string },
	previous: { status?: string } | undefined
): boolean {
	return previous?.status === 'trialing' && subscription.status === 'active';
}
