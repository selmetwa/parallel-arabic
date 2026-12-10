import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabaseClient', () => ({ supabase: {} }));

const { withinCap, DAILY_GENERATIONS } = await import('./cap');

describe('withinCap', () => {
	it('allows generations up to the daily limit', () => {
		expect(withinCap(0)).toBe(true);
		expect(withinCap(DAILY_GENERATIONS - 1)).toBe(true);
		expect(withinCap(DAILY_GENERATIONS)).toBe(false);
	});
});
