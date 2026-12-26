/**
 * The two kinds of lesson a learner can build from tutor notes.
 *
 * quick:         recognise and use each word again, fast. No writing, speaking,
 *                reading passage or roleplay.
 * comprehensive: the full lesson: writing, speaking, sentence practice, a short
 *                reading and a roleplay.
 *
 * More kept words than `wordsPerLesson` are split into several lessons.
 */
export type TutorLessonMode = 'quick' | 'comprehensive';

export const TUTOR_LESSON_MODES: Record<
	TutorLessonMode,
	{ label: string; wordsPerLesson: number; stepsPerWord: number }
> = {
	quick: { label: 'Quick refresh', wordsPerLesson: 25, stepsPerWord: 2.3 },
	comprehensive: { label: 'Comprehensive', wordsPerLesson: 20, stepsPerWord: 4.5 }
};

export const DEFAULT_TUTOR_LESSON_MODE: TutorLessonMode = 'quick';

export function isTutorLessonMode(value: unknown): value is TutorLessonMode {
	return value === 'quick' || value === 'comprehensive';
}

/** About how long one lesson of `words` words takes (13 s a step, as the notes page estimates). */
export function lessonMinutes(mode: TutorLessonMode, words: number): number {
	return Math.max(3, Math.round((words * TUTOR_LESSON_MODES[mode].stepsPerWord * 13) / 60));
}
