/**
 * Stripe (web) plans. The iOS app sells its own monthly and annual products
 * through Apple, with StoreKit prices (RevenueCatService.getPlans), so never
 * render these prices inside the WebView. Only the labels are shared.
 * Price IDs live in STRIPE_MONTHLY_PRICE_ID / STRIPE_ANNUAL_PRICE_ID.
 */
export type PlanId = 'monthly' | 'annual';

export const PLANS = {
	monthly: { label: 'Monthly', price: '$10/month' },
	annual: { label: 'Annual', price: '$96/year', perMonth: '$8/mo', savings: 'Save 20%' }
} as const;

export function isPlanId(value: unknown): value is PlanId {
	return value === 'monthly' || value === 'annual';
}

/**
 * Web-only discount offers, reached at /offer/[id]. `coupon` is a Stripe coupon ID.
 * The ANNUAL40 coupon is on the product that holds both prices, so the offer pins
 * the plan to annual itself.
 */
export const OFFERS = {
	annual40: {
		coupon: 'ANNUAL40',
		plan: 'annual',
		percentOff: 40,
		firstYearPrice: '$57.60',
		/** Last moment the offer can be claimed: end of Jan 5, 2027 (US Pacific). */
		expiresAt: Date.parse('2027-01-06T08:00:00Z'),
		deadlineLabel: 'January 5'
	}
} as const satisfies Record<
	string,
	{ coupon: string; plan: PlanId; percentOff: number; firstYearPrice: string; expiresAt: number; deadlineLabel: string }
>;

export type OfferId = keyof typeof OFFERS;

/** The offer, if `id` names one that can still be claimed. */
export function activeOffer(id: unknown, now = Date.now()) {
	if (typeof id !== 'string' || !Object.hasOwn(OFFERS, id)) return null;
	const offer = OFFERS[id as OfferId];
	return offer.expiresAt > now ? offer : null;
}
