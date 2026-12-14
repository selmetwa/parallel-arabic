import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { StripeService } from '$lib/services/stripe.service';
import { ownStripeSubscription } from '$lib/server/own-stripe-subscription';
import { syncStripeSubscription } from '$lib/server/stripe-link';

/** Switch the signed-in user's monthly Stripe plan to annual. */
export const POST: RequestHandler = async ({ locals }) => {
	const owned = await ownStripeSubscription(locals);
	if ('denied' in owned) return owned.denied;

	const annualPriceId = env.STRIPE_ANNUAL_PRICE_ID;
	if (!annualPriceId) return json({ error: 'The annual plan is not available right now' }, { status: 500 });

	const result = await StripeService.switchToAnnual(owned.subscriptionId, annualPriceId);
	if ('error' in result) return json({ error: result.error }, { status: 400 });
	await syncStripeSubscription(result.id);

	return json({ success: true });
};
