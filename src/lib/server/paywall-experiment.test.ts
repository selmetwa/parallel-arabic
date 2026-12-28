import { describe, expect, it } from 'vitest';
import { isPaywallExempt } from './paywall-experiment';

describe('isPaywallExempt', () => {
	it('keeps the songs hub and song pages free', () => {
		expect(isPaywallExempt('/songs')).toBe(true);
		expect(isPaywallExempt('/songs/egyptian-arabic/tamally-maak')).toBe(true);
	});

	it('only matches whole path segments', () => {
		expect(isPaywallExempt('/songsxyz')).toBe(false);
		expect(isPaywallExempt('/videos')).toBe(false);
	});
});
