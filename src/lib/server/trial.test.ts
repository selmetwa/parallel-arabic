import { describe, expect, it } from 'vitest';
import { appleTrialColumns, isStripeTrialConversion, stripeTrialColumns } from './trial';

describe('stripeTrialColumns', () => {
	it('records the trial in ms while trialing', () => {
		expect(stripeTrialColumns({ status: 'trialing', trial_start: 100, trial_end: 700 })).toEqual({
			trial_started_at: 100_000,
			trial_ends_at: 700_000
		});
	});

	it('clears the end once the trial is over, even though Stripe keeps trial_end', () => {
		expect(stripeTrialColumns({ status: 'active', trial_start: 100, trial_end: 700 })).toEqual({
			trial_ends_at: null
		});
	});
});

describe('appleTrialColumns', () => {
	it('records a trial purchase', () => {
		expect(
			appleTrialColumns({ type: 'INITIAL_PURCHASE', period_type: 'TRIAL', purchased_at_ms: 5, expiration_at_ms: 9 })
		).toEqual({ trial_started_at: 5, trial_ends_at: 9 });
	});

	it('keeps the original start on a product change during the trial', () => {
		expect(
			appleTrialColumns({ type: 'PRODUCT_CHANGE', period_type: 'TRIAL', purchased_at_ms: 7, expiration_at_ms: 9 })
		).toEqual({ trial_ends_at: 9 });
	});

	it('clears the end on the first paid renewal', () => {
		expect(appleTrialColumns({ type: 'RENEWAL', period_type: 'NORMAL', expiration_at_ms: 99 })).toEqual({
			trial_ends_at: null
		});
	});
});

describe('isStripeTrialConversion', () => {
	it('is true only for trialing → active', () => {
		expect(isStripeTrialConversion({ status: 'active' }, { status: 'trialing' })).toBe(true);
		expect(isStripeTrialConversion({ status: 'past_due' }, { status: 'trialing' })).toBe(false);
		expect(isStripeTrialConversion({ status: 'active' }, {})).toBe(false);
		expect(isStripeTrialConversion({ status: 'active' }, undefined)).toBe(false);
	});
});
