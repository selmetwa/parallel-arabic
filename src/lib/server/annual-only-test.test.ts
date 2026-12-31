import { beforeEach, describe, expect, it, vi } from 'vitest';
import { offerAnnualOnly } from './annual-only-test';

const getFlag = vi.fn();
const evaluateFlags = vi.fn();
vi.mock('$lib/server/posthog', () => ({ getPostHogClient: () => ({ evaluateFlags }) }));

const user = { id: '1', paywall_variant: 'hard', paywall_variant_assigned_at: Date.parse('2027-01-02') };

describe('offerAnnualOnly', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		evaluateFlags.mockResolvedValue({ getFlag });
		getFlag.mockReturnValue('test');
	});

	it('follows the flag for new web and app signups', async () => {
		expect(await offerAnnualOnly(user, { count: true })).toBe(true);
		expect(getFlag).toHaveBeenCalledWith('annual-only', { sendFeatureFlagEvents: true });
		expect(await offerAnnualOnly({ ...user, paywall_variant: 'hard_ios' }, { count: true })).toBe(true);
		getFlag.mockReturnValue('control');
		expect(await offerAnnualOnly(user, { count: true })).toBe(false);
	});

	it('offers both plans when the flag is off or PostHog fails', async () => {
		getFlag.mockReturnValue(undefined);
		expect(await offerAnnualOnly(user, { count: true })).toBe(false);
		vi.spyOn(console, 'error').mockImplementationOnce(() => {});
		evaluateFlags.mockRejectedValue(new Error('timeout'));
		expect(await offerAnnualOnly(user, { count: true })).toBe(false);
	});

	it('never enters the old free plan or earlier signups', async () => {
		for (const over of [
			{ paywall_variant: 'freemium' },
			{ paywall_variant: null },
			{ paywall_variant_assigned_at: Date.parse('2026-12-20') },
			{ paywall_variant_assigned_at: null }
		]) {
			expect(await offerAnnualOnly({ ...user, ...over }, { count: true })).toBe(false);
		}
		expect(evaluateFlags).not.toHaveBeenCalled();
	});
});
