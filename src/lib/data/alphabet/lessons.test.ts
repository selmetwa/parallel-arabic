import { describe, expect, it } from 'vitest';
import { ALL_DIALECTS } from '$lib/constants/dialects';
import { generatedLessonV2Schema } from '$lib/schemas/lesson-v2-schema';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';
import { ALPHABET_LESSONS, buildAlphabetLesson, glyphOf } from './lessons';
import { LETTER_KEYS } from './letters';

describe('alphabet lessons', () => {
	it('cover every letter once', () => {
		expect(ALPHABET_LESSONS.flatMap((l) => l.keys).sort()).toEqual([...LETTER_KEYS].sort());
	});

	it.each(ALL_DIALECTS)('build valid lessons for %s', (dialect) => {
		ALPHABET_LESSONS.forEach((_, i) => {
			const lesson = buildAlphabetLesson(i, dialect);
			expect(() => generatedLessonV2Schema.parse(lesson)).not.toThrow();
			for (const step of lesson.steps) {
				if (step.type === 'letter-quiz') {
					expect(step.options[step.correctIndex].key).toBe(step.key);
					expect(new Set(step.options.map((o) => o.key)).size).toBe(step.options.length);
				}
				if (step.type === 'multiple-choice') {
					expect(step.options.filter((o) => o.isCorrect)).toHaveLength(1);
					expect(step.options[step.correctIndex].isCorrect).toBe(true);
				}
			}
		});
	});

	it.each(ALL_DIALECTS)('give each letter a %s word that has it', (dialect) => {
		ALPHABET_LESSONS.forEach((l, i) => {
			const lesson = buildAlphabetLesson(i, dialect);
			l.keys.forEach((key, j) => {
				const word = lesson.vocab[j];
				expect(normalizeArabicText(word.arabic)).toContain(normalizeArabicText(glyphOf(key)));
				expect(normalizeArabicText(word.arabicTashkeel)).toBe(normalizeArabicText(word.arabic));
			});
		});
	});

	it('builds the same steps every time, so resume lands on the same step', () => {
		expect(buildAlphabetLesson(2, 'iraqi')).toEqual(buildAlphabetLesson(2, 'iraqi'));
	});
});
