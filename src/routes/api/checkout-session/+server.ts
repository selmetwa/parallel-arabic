import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isPlanId } from '$lib/constants/pricing';
import { createCheckoutSession } from '$lib/server/checkout';

/**
 * Creates an embedded Stripe Checkout session and returns its client secret, so the
 * trial offer can mount the payment form in place instead of leaving for
 * /pricing/checkout. Stripe still sends them to /pricing/subscribed when they finish.
 */
export const POST: RequestHandler = async ({ request, locals: { safeGetSession } }) => {
	const { session } = await safeGetSession();
	if (!session?.user) return json({ error: 'Unauthorized' }, { status: 401 });

	const body = await request.json().catch(() => null);
	const plan = body?.plan ?? null;
	if (plan !== null && !isPlanId(plan)) return json({ error: 'Unknown plan' }, { status: 400 });

	const result = await createCheckoutSession(session.user.id, plan);
	if (result.ok) return json({ clientSecret: result.clientSecret, withTrial: result.withTrial });
	if ('redirect' in result) return json({ redirect: result.redirect });
	return json({ error: result.error }, { status: result.status });
};
