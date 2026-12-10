import { describe, expect, it } from 'vitest';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { missedOften, wordStats, wordsIn, type AssignmentResult } from './metrics';

const v = (arabic: string, english: string, partOfSpeech = 'noun'): ExtractedItem => ({
	kind: 'vocab',
	arabic,
	arabicTashkeel: arabic,
	english,
	transliteration: '',
	wordAlignments: [],
	partOfSpeech,
	explanation: '',
	sourceLine: arabic,
	group: 'Words'
});

const s1 = { id: 's1', session_date: 1, created_at: 1, selection: null, extraction: { items: [v('قبض', 'to get paid'), v('جودة', 'quality')] } };
const s2 = {
	id: 's2',
	session_date: 2,
	created_at: 2,
	selection: [0, 1],
	extraction: { items: [v('جوده', 'quality'), v('رطوبة', 'humidity'), v('مرتب', 'salary')] }
};
const result = (items: [string, boolean][]): AssignmentResult => ({
	score: 0,
	total: items.length,
	items: items.map(([w, correct]) => ({ prompt: '', expected: '', given: '', correct, words: [w] }))
});

describe('wordStats', () => {
	it('lists kept words once across sessions with right/wrong counts', () => {
		const stats = wordStats([s1, s2], [result([['قبض', false], ['قبض', false], ['جودة', true], ['رطوبه', true]])]);
		expect(stats.map((s) => s.item.arabic)).toEqual(['قبض', 'رطوبة', 'جودة']);
		expect(stats[0]).toMatchObject({ right: 0, wrong: 2 });
		expect(stats.find((s) => s.item.arabic === 'رطوبة')).toMatchObject({ right: 1, wrong: 0, sessionId: 's2' });
	});

	it('leaves out unticked words and sentences', () => {
		const withSentence = { ...s1, extraction: { items: [...s1.extraction.items, v('دة صعب لينا', 'this is hard for us', 'sentence')] } };
		expect(wordStats([withSentence], []).map((s) => s.item.arabic)).toEqual(['قبض', 'جودة']);
	});
});

describe('missedOften', () => {
	it('needs two misses and more misses than hits', () => {
		expect(missedOften({ right: 0, wrong: 2 })).toBe(true);
		expect(missedOften({ right: 2, wrong: 2 })).toBe(false);
		expect(missedOften({ right: 0, wrong: 1 })).toBe(false);
	});
});

describe('wordsIn', () => {
	it('finds session words inside a sentence, with attached prefixes', () => {
		expect(wordsIn('القهوة الصبح بتخليني مركز', ['قهوة', 'مركز', 'جودة'])).toEqual(['قهوة', 'مركز']);
		expect(wordsIn('خلي بالك يا حبيبي', ['خلي بالك'])).toEqual(['خلي بالك']);
	});
});
