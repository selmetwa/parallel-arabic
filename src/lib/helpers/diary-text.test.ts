import { describe, expect, it } from 'vitest';
import { arabicForKey, chipify, keyGlyph, parseEntry, serializeEntry, splitLatinRuns, writtenInArabic } from './diary-text';

describe('chipify', () => {
	it('turns Latin into chips and joins chips split by spaces, keeping every character', () => {
		const input = [
			{ kind: 'text' as const, text: 'رحت ' },
			{ kind: 'english' as const, text: 'the' },
			{ kind: 'text' as const, text: ' market و' },
			{ kind: 'english' as const, text: 'tomato' },
			{ kind: 'text' as const, text: 's.' }
		];
		const out = chipify(input);
		expect(out).toEqual([
			{ kind: 'text', text: 'رحت ' },
			{ kind: 'english', text: 'the market' },
			{ kind: 'text', text: ' و' },
			{ kind: 'english', text: 'tomatos' },
			{ kind: 'text', text: '.' }
		]);
		const chars = (segs: { text: string }[]) => segs.map((s) => s.text).join('');
		expect(chars(out)).toBe(chars(input));
	});

	it('leaves Arabic-only text as it is', () => {
		expect(chipify([{ kind: 'text', text: 'اليوم كان حلو' }])).toEqual([{ kind: 'text', text: 'اليوم كان حلو' }]);
	});
});

describe('parseEntry / serializeEntry', () => {
	it('splits bracketed English out of Arabic and back', () => {
		const body = 'رحت [the market] واشتريت [tomatoes].';
		const segments = parseEntry(body);
		expect(segments).toEqual([
			{ kind: 'text', text: 'رحت ' },
			{ kind: 'english', text: 'the market' },
			{ kind: 'text', text: ' واشتريت ' },
			{ kind: 'english', text: 'tomatoes' },
			{ kind: 'text', text: '.' }
		]);
		expect(serializeEntry(segments)).toBe(body);
	});

	it('leaves text with no brackets alone', () => {
		expect(parseEntry('اليوم كان حلو')).toEqual([{ kind: 'text', text: 'اليوم كان حلو' }]);
		expect(parseEntry('')).toEqual([]);
	});
});

describe('splitLatinRuns', () => {
	it('keeps neighbouring Latin words in one run, and Arabic and punctuation outside it', () => {
		expect(splitLatinRuns('رحت el souq, واشتريت tomatoes.')).toEqual([
			{ kind: 'text', text: 'رحت ' },
			{ kind: 'english', text: 'el souq' },
			{ kind: 'text', text: ', واشتريت ' },
			{ kind: 'english', text: 'tomatoes' },
			{ kind: 'text', text: '.' }
		]);
	});

	it("keeps 3/7/2 transliteration and apostrophes in the word", () => {
		expect(splitLatinRuns('ra7t ma3 2a5oya don\'t')).toEqual([{ kind: 'english', text: "ra7t ma3 2a5oya don't" }]);
	});

	it('leaves numbers on their own as text', () => {
		expect(splitLatinRuns('عندي 3 قطط')).toEqual([{ kind: 'text', text: 'عندي 3 قطط' }]);
	});
});

describe('writtenInArabic', () => {
	it('is true for Arabic with some English, false for Franco', () => {
		expect(writtenInArabic('رحت السوق واشتريت tomatoes')).toBe(true);
		expect(writtenInArabic('ana ra7t el souq w eshtareet tomatoes')).toBe(false);
		expect(writtenInArabic('ana ra7t السوق el naharda')).toBe(false);
		expect(writtenInArabic('')).toBe(true);
	});
});

describe('arabicForKey', () => {
	it('maps physical keys to the Arabic layout, with shift', () => {
		expect(arabicForKey('KeyH', false)).toBe('ا');
		expect(arabicForKey('KeyH', true)).toBe('أ');
		expect(arabicForKey('KeyD', true)).toBe('ي');
		expect(arabicForKey('Space', false)).toBe(null);
	});

	it('shows tashkeel on a dotted circle', () => {
		expect(keyGlyph('َ')).toBe('◌َ');
		expect(keyGlyph('ب')).toBe('ب');
	});
});
