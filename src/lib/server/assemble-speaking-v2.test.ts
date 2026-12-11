import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { assembleLessonV2 } from './assemble-lesson-v2';
import { assembleSpeakingLesson, SPEAKING_MIN_RECURRENCE } from './assemble-speaking-v2';
import { recurrenceHistogram } from './assemble-lesson-v2';
import {
	generatedLessonV2Schema,
	speakingSourceSchema,
	type LessonStepV2,
	type VocabItem
} from '$lib/schemas/lesson-v2-schema';

// A real v2 lesson (Saudi A2, The Kitchen and Its Tools: 15 words) as stored.
const raw = JSON.parse(readFileSync(join(__dirname, '../../../content/lessons-v2/saudi/base-a2-u03.json'), 'utf-8'));
const v2 = assembleLessonV2({
	topicId: 'base-a2-u03',
	title: 'The Kitchen and Its Tools',
	dialect: 'saudi',
	level: 'A2',
	objectives: [],
	vocab: raw.vocab,
	pool: raw.pool,
	passages: raw.passages,
	scenario: raw.scenario
});
const vocab: VocabItem[] = v2.vocab;
const word = (i: number) => vocab[i];
const line = (i: number, speaker: 'a' | 'b') => ({ ...word(i), speaker, keyWords: [word(i).english] });
const sentence = (i: number) => ({
	arabic: word(i).arabic,
	arabicTashkeel: word(i).arabicTashkeel,
	english: word(i).english,
	transliteration: word(i).transliteration,
	wordAlignments: word(i).wordAlignments
});

// One conversation per chunk of 4 (words 0–3, 4–7, 8–11, 12–14).
const source = speakingSourceSchema.parse({
	roles: { a: 'Friend', b: 'You' },
	learnerRole: 'b',
	conversations: [0, 4, 8, 12].map((start) => {
		const idx = [start, start + 1, start + 2].filter((i) => i < vocab.length);
		return {
			title: `Scene ${start}`,
			targetWords: idx.map((i) => word(i).english),
			lines: idx.map((i, k) => line(i, k % 2 ? 'b' : 'a'))
		};
	}),
	exchanges: [1, 5, 9, 13].map((i) => ({
		prompt: sentence(i - 1),
		reply: sentence(i),
		keyWords: [word(i).english],
		targetWords: [word(i - 1).english, word(i).english]
	})),
	roleplay: {
		situation: 'Cooking dinner together.',
		studentRole: 'Cook',
		otherRole: 'Friend',
		goalEnglish: 'Make dinner',
		missions: ['Ask for the pot', 'Say what you are cutting'],
		targetWords: [word(1).english, word(12).english]
	}
});

const lesson = generatedLessonV2Schema.parse(assembleSpeakingLesson(v2, source));

/** Words a step uses, for the introduced-before-use check. */
function wordsIn(step: LessonStepV2): string[] {
	if (step.type === 'translate' && step.audioOnly) {
		return step.options.map((o) => o.english).filter((e) => vocab.some((v) => v.english === e));
	}
	return 'targetWords' in step ? step.targetWords : [];
}

describe('assembleSpeakingLesson', () => {
	it('is a speaking-track lesson with no typing, reorder or reading', () => {
		expect(lesson.track).toBe('speaking');
		expect(lesson.steps.some((s) => ['typing', 'reorder', 'reading'].includes(s.type))).toBe(false);
	});

	it('never uses a word before its vocab-intro', () => {
		const introduced = new Set<string>();
		for (const step of lesson.steps) {
			if (step.type === 'vocab-intro') step.items.forEach((v) => introduced.add(v.english));
			else if (step.type !== 'tutor-conversation') {
				wordsIn(step).forEach((w) => expect(introduced.has(w), `${step.type} uses ${w}`).toBe(true));
			}
		}
	});

	it('puts a conversation after every chunk, before the next one', () => {
		const types = lesson.steps.map((s) => s.type);
		const intros = types.flatMap((t, i) => (t === 'vocab-intro' ? [i] : []));
		intros.forEach((start, k) => {
			const end = intros[k + 1] ?? types.length;
			expect(types.slice(start, end)).toContain('conversation');
		});
	});

	it('listens with the text hidden and recycles every word', () => {
		expect(lesson.steps.some((s) => s.type === 'translate' && s.audioOnly)).toBe(true);
		const histogram = recurrenceHistogram(lesson);
		expect(Math.min(...Object.values(histogram))).toBeGreaterThanOrEqual(SPEAKING_MIN_RECURRENCE);
	});

	it('uses every exchange and ends with the role-play and its goals', () => {
		expect(lesson.steps.filter((s) => s.type === 'respond')).toHaveLength(source.exchanges.length);
		const last = lesson.steps.at(-1)!;
		expect(last.type).toBe('tutor-conversation');
		expect(last.type === 'tutor-conversation' && last.missions).toEqual(source.roleplay.missions);
	});
});
