import { describe, expect, it } from 'vitest';
import { allowedForms, offVocabRatio } from './chat-check';

const allowed = allowedForms(['خلى', 'القهوة الصبح بتخليني مركز', 'مبسوط'], ['انا', 'ايه', 'اللي', 'في']);

describe('offVocabRatio', () => {
	it('is zero for a reply built from the lesson', () => {
		expect(offVocabRatio('ايه اللي بيخليك مبسوط؟', allowed)).toBeLessThan(0.3);
		expect(offVocabRatio('القهوة بتخليني مركز', allowed)).toBe(0);
	});
	it('rises when the reply uses words outside the lesson', () => {
		expect(offVocabRatio('الطقس النهارده جميل والسماء صافية', allowed)).toBeGreaterThan(0.8);
	});
	it('ignores English and punctuation', () => {
		expect(offVocabRatio('Good job! 👍', allowed)).toBe(0);
	});
});
