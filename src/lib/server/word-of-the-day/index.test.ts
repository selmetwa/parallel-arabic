import { describe, expect, it } from 'vitest';
import { addDays, parseWordList, pickDayWords, wordList } from './index';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';

const list = parseWordList(`# test
مَيّة | mayya | water
عيش | 3eesh | bread
بيت | beet | house
`);

describe('parseWordList', () => {
	it('takes one word from each topic in turn', () => {
		const mixed = parseWordList(`## food
مَيّة | mayya | water
عيش | 3eesh | bread
لَبَن | laban | milk
## numbers
واحِد | waa7id | one
اِتنين | itneen | two`);
		expect(mixed.map((w) => w.english)).toEqual(['water', 'one', 'bread', 'two', 'milk']);
	});

	it('reads arabic | transliteration | english lines and skips comments', () => {
		expect(list).toEqual([
			{ arabic: 'مَيّة', transliteration: 'mayya', english: 'water' },
			{ arabic: 'عيش', transliteration: '3eesh', english: 'bread' },
			{ arabic: 'بيت', transliteration: 'beet', english: 'house' }
		]);
	});
});

describe('pickDayWords', () => {
	it('moves one word along the list each day and wraps around', () => {
		const today = pickDayWords(list, '2026-01-01', new Set(), 1)[0];
		const tomorrow = pickDayWords(list, '2026-01-02', new Set(), 1)[0];
		const in3 = pickDayWords(list, '2026-01-04', new Set(), 1)[0];
		expect(today.english).toBe('water');
		expect(tomorrow.english).toBe('bread');
		expect(in3.english).toBe('water');
	});

	it('dates each word and skips saved ones, matching without tashkeel', () => {
		const saved = new Set([normalizeArabicText('ميّة')]);
		const words = pickDayWords(list, '2026-01-01', saved, 2);
		expect(words.map((w) => [w.day, w.english])).toEqual([
			['2026-01-01', 'bread'],
			['2026-01-02', 'house']
		]);
	});

	it('still fills every day when everything is saved', () => {
		const saved = new Set(list.map((w) => normalizeArabicText(w.arabic).trim()));
		expect(pickDayWords(list, '2026-01-01', saved, 5)).toHaveLength(5);
	});
});

describe('addDays', () => {
	it('crosses month and year ends', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
	});
});

describe('word lists', () => {
	it('has a list for every dialect, each word complete and once only', () => {
		for (const dialect of ['egyptian-arabic', 'levantine', 'darija', 'fusha', 'iraqi', 'khaleeji', 'saudi']) {
			const words = wordList(dialect);
			// Not the Egyptian fallback.
			if (dialect !== 'egyptian-arabic') expect(words, dialect).not.toBe(wordList('egyptian-arabic'));
			expect(words.length, dialect).toBeGreaterThanOrEqual(300);
			// Exact spelling: إنتَ / إنتِ or حَبّ / حُب are different words.
			const keys = words.map((w) => w.arabic);
			const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
			expect(dupes, dialect).toEqual([]);
			// 3/7/2 chat-style transliteration: plain ASCII only.
			const odd = words.filter((w) => !/^[a-z0-9' -]+$/i.test(w.transliteration)).map((w) => w.transliteration);
			expect(odd, dialect).toEqual([]);
		}
	});
});
