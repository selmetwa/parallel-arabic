import { describe, expect, it } from 'vitest';
import { cleanResult } from './result';

describe('cleanResult', () => {
	it('recounts the score from the items', () => {
		const r = cleanResult({ score: 99, total: 99, items: [{ prompt: 'a', correct: true, words: ['x'] }, { correct: false }] });
		expect(r).toMatchObject({ score: 1, total: 2 });
		expect(r!.items[1]).toEqual({ prompt: '', expected: '', given: '', correct: false, words: [] });
	});
	it('rejects junk', () => {
		expect(cleanResult(null)).toBeNull();
		expect(cleanResult({ items: 'no' })).toBeNull();
	});
	it('only treats a literal true as correct', () => {
		expect(cleanResult({ items: [{ correct: 'yes' }] })!.score).toBe(0);
	});
});
