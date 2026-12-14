import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { activeOffer, type OfferId } from '$lib/constants/pricing';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { createCheckoutSession } from '$lib/server/checkout';

/**
 * A discount offer link from an email, e.g. /pricing/offer/annual40. Signed-out
 * visitors log in and come back here; the offer is applied at checkout.
 */
export const load: PageServerLoad = async ({ params, locals, url }) => {
	const offer = activeOffer(params.offer);
	if (!offer) return { offer: null, alreadySubscribed: false };

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const user = (locals as any).user;
	if (!user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);

	return { offer, alreadySubscribed: checkUserSubscription(user) };
};

export const actions: Actions = {
	claim: async ({ params, cookies, locals: { safeGetSession } }) => {
		const offer = activeOffer(params.offer);
		if (!offer) return fail(410, { error: 'This offer has ended.' });

		const { session } = await safeGetSession();
		if (!session?.user) redirect(303, `/login?next=/pricing/offer/${params.offer}`);

		const result = await createCheckoutSession(session.user.id, offer.plan, {
			id: params.offer as OfferId,
			coupon: offer.coupon,
			plan: offer.plan
		});
		if (!result.ok) {
			if ('redirect' in result) redirect(303, result.redirect);
			return fail(result.status, { error: result.error });
		}

		cookies.set('client-secret', result.clientSecret, { path: '/', httpOnly: true, secure: true });
		redirect(303, '/pricing/checkout');
	}
};
