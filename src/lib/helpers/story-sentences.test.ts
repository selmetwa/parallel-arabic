import { describe, expect, it } from 'vitest';
import { filterValidSentences, sentenceHasValidTashkeel, stripTashkeel } from './story-sentences';

const sentence = (arabic: string, english = 'hi', transliteration = 'ahlan') => ({
	arabic: { text: arabic },
	english: { text: english },
	transliteration: { text: transliteration }
});

describe('filterValidSentences', () => {
	it('keeps complete sentences and drops ones with blank or missing fields', () => {
		const good = sentence('أهلا');
		const result = filterValidSentences([
			good,
			sentence('أهلا', ''),
			sentence('  '),
			{ arabic: { text: 'أهلا' }, english: { text: 'hi' } }
		] as never[]);
		expect(result).toEqual([good]);
	});
});

describe('sentenceHasValidTashkeel', () => {
	it('accepts tashkeel that matches the Arabic word for word', () => {
		expect(
			sentenceHasValidTashkeel({ arabic: { text: 'أنا رحت' }, arabicTashkeel: { text: 'أَنا رُحت' } })
		).toBe(true);
	});

	it('rejects text with no diacritics', () => {
		expect(
			sentenceHasValidTashkeel({ arabic: { text: 'أنا رحت' }, arabicTashkeel: { text: 'أنا رحت' } })
		).toBe(false);
	});

	it('rejects tashkeel with a different word count', () => {
		expect(
			sentenceHasValidTashkeel({ arabic: { text: 'أنا رحت' }, arabicTashkeel: { text: 'أَنا' } })
		).toBe(false);
	});

	it('rejects a missing tashkeel field', () => {
		expect(sentenceHasValidTashkeel({ arabic: { text: 'أنا' } })).toBe(false);
	});
});

describe('stripTashkeel', () => {
	it('removes harakat', () => {
		expect(stripTashkeel('رُحْت')).toBe('رحت');
	});
});
