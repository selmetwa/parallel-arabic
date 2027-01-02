import { describe, expect, it } from 'vitest';
import type { ExtractedItem, TutorExtraction } from '$lib/schemas/tutor-notes-schema';
import { grammarFromNotes } from './diary-grammar';

const item = (kind: 'vocab' | 'concept', arabic: string, english: string, sourceLine = '', explanation = ''): ExtractedItem => ({
	kind,
	arabic,
	arabicTashkeel: arabic,
	english,
	transliteration: '',
	wordAlignments: [],
	partOfSpeech: '',
	explanation,
	sourceLine,
	group: kind === 'concept' ? 'Grammar' : 'Words'
});

const note = (id: string, items: ExtractedItem[], selection: number[] | null = null, dialect = 'egyptian-arabic') => ({
	id,
	title: `Note ${id}`,
	dialect,
	selection,
	extraction: { items, uncovered: [] } as TutorExtraction
});

describe('grammarFromNotes', () => {
	it('lists grammar points and skips vocab', () => {
		const out = grammarFromNotes([
			note('a', [
				item('vocab', 'قلم', 'pen'),
				item('concept', 'بـ + tool', 'ب for tools', 'ب for tools || كتبت بالقلم || باكل بالمعلقة', 'Use بـ for the thing you do it with.')
			])
		]);
		expect(out).toEqual([
			{
				pattern: 'بـ + tool',
				title: 'ب for tools',
				explanation: 'Use بـ for the thing you do it with.',
				dialect: 'egyptian-arabic',
				noteId: 'a',
				noteTitle: 'Note a'
			}
		]);
	});

	it('lists a point once across notes, and leaves out unticked ones', () => {
		const shared = item('concept', 'بـ', 'ب for tools');
		const out = grammarFromNotes([
			note('a', [shared, item('concept', 'كان', 'past with kan')], [0]),
			note('b', [shared, item('concept', 'هـ', 'future with ha')])
		]);
		expect(out.map((g) => g.title)).toEqual(['ب for tools', 'future with ha']);
	});

	it('keeps the same point in two dialects apart', () => {
		const out = grammarFromNotes([
			note('a', [item('concept', 'بـ', 'b- present')]),
			note('b', [item('concept', 'بـ', 'b- present')], null, 'levantine')
		]);
		expect(out).toHaveLength(2);
	});
});
