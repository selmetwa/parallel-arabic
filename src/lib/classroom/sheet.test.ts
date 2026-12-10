import { describe, expect, it } from 'vitest';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { buildSheet } from './sheet';

function item(p: Partial<ExtractedItem> & Pick<ExtractedItem, 'arabic' | 'english'>): ExtractedItem {
	return {
		kind: 'vocab',
		arabicTashkeel: p.arabic,
		transliteration: '',
		wordAlignments: [],
		partOfSpeech: 'noun',
		explanation: '',
		sourceLine: p.arabic,
		group: 'Words',
		...p
	};
}

// From a real class doc.
const line = 'قمور - قمورة - قمامير good looking';
const items: ExtractedItem[] = [
	item({ arabic: 'قمور', english: 'good-looking (m)', sourceLine: line, group: 'Describing people' }),
	item({ arabic: 'قمورة', english: 'good-looking (f)', sourceLine: line, group: 'Describing people' }),
	item({ arabic: 'قمامير', english: 'good-looking (pl)', sourceLine: line, group: 'Describing people' }),
	item({ arabic: 'قبض', english: 'to get paid', partOfSpeech: 'verb', group: 'Work' }),
	item({
		arabic: 'القهوة الصبح بتخليني مركز',
		english: 'Coffee in the morning makes me focused',
		partOfSpeech: 'sentence',
		sourceLine: '| | القهوة الصبح بتخليني مركز | Coffee in the morning makes me focused |'
	}),
	item({ arabic: 'مينفعش تشغل التكيف و تسيب الشباك مفتوح', english: "You can't run the AC with the window open", partOfSpeech: 'sentence' }),
	item({
		kind: 'concept',
		arabic: 'خلّى + object',
		english: 'خلّى: make someone feel or do',
		partOfSpeech: '',
		explanation: 'خلّى means to make someone feel or do something, to let, or to keep.',
		sourceLine: 'خلى - ي || القهوة الصبح بتخليني مركز || الاكل دة بيخليني مبسوط',
		group: 'Grammar'
	})
];

describe('buildSheet', () => {
	it('keeps forms from one line together under their topic', () => {
		const sheet = buildSheet(items);
		const people = sheet.words.find(([g]) => g === 'Describing people')!;
		expect(people[1]).toHaveLength(1);
		expect(people[1][0].map((w) => w.arabic)).toEqual(['قمور', 'قمورة', 'قمامير']);
		expect(sheet.wordCount).toBe(4);
	});

	it('puts class sentences under the grammar point that quotes them', () => {
		const sheet = buildSheet(items);
		expect(sheet.grammar).toHaveLength(1);
		expect(sheet.grammar[0].sentences.map((s) => s.english)).toEqual(['Coffee in the morning makes me focused']);
		expect(sheet.sentences.map((s) => s.english)).toEqual(["You can't run the AC with the window open"]);
	});

	it('shows only kept items once a selection is saved', () => {
		const sheet = buildSheet(items, [0, 3, 6]);
		expect(sheet.wordCount).toBe(2);
		expect(sheet.grammar[0].sentences).toHaveLength(0);
		expect(sheet.sentences).toHaveLength(0);
	});
});
