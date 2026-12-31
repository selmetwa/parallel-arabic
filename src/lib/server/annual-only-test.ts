/**
 * A/B test: half of new signups, web and app, are offered only the annual plan, the rest
 * choose between monthly and annual as before. The split is the PostHog flag
 * below; turning it off puts everyone back on both plans straight away.
 */
import { getPostHogClient } from '$lib/server/posthog';

export const ANNUAL_ONLY_FLAG = 'annual-only';

/** Earlier signups have already seen both plans, so they stay out. Move this to the launch date if it slips. */
const SIGNED_UP_SINCE = Date.parse('2027-01-01T00:00:00Z');

interface TestUser {
	id: string;
	paywall_variant?: string | null;
	paywall_variant_assigned_at?: number | null;
}

/**
 * Whether to offer this user only the annual plan. False when PostHog can't be
 * reached. `count` enters them in the experiment: once, as onboarding ends.
 */
export async function offerAnnualOnly(user: TestUser, { count }: { count: boolean }): Promise<boolean> {
	const gated = user.paywall_variant === 'hard' || user.paywall_variant === 'hard_ios';
	if (!gated || (user.paywall_variant_assigned_at ?? 0) < SIGNED_UP_SINCE) return false;
	const posthog = getPostHogClient();
	if (!posthog) return false;
	try {
		const flags = await posthog.evaluateFlags(String(user.id), { flagKeys: [ANNUAL_ONLY_FLAG] });
		return flags.getFlag(ANNUAL_ONLY_FLAG, { sendFeatureFlagEvents: count }) === 'test';
	} catch (e) {
		console.error('annual-only flag:', e);
		return false;
	}
}
