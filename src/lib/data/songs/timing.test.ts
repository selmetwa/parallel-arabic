import { describe, expect, it } from 'vitest';
import { MAX_LINE_SECONDS, startsAreValid, timingsFromStarts } from './timing';

describe('timingsFromStarts', () => {
	it('runs each line until the next one starts', () => {
		expect(timingsFromStarts([10, 13.5, 16])).toEqual([
			{ start: '10.00', dur: '3.50' },
			{ start: '13.50', dur: '2.50' },
			{ start: '16.00', dur: '4.00' }
		]);
	});

	it('caps a line before a long break', () => {
		expect(timingsFromStarts([10, 60])[0].dur).toBe(MAX_LINE_SECONDS.toFixed(2));
	});
});

describe('startsAreValid', () => {
	it('needs every line timed, in order', () => {
		expect(startsAreValid([1, 2, 3])).toBe(true);
		expect(startsAreValid([1, null, 3])).toBe(false);
		expect(startsAreValid([1, 3, 2])).toBe(false);
		expect(startsAreValid([])).toBe(false);
	});
});
