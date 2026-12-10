import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '$lib/supabaseClient';
import { uploadLessonToStorage } from '$lib/helpers/storage-helpers';
import { invalidateLessonCaches } from '$lib/server/redis';
import { learnerVariety } from '$lib/server/learner-variety';
import { generateCustomLesson, WORDS_BY_LENGTH, type CustomLevel } from '$lib/server/custom-lesson-v2';
import { saveWords } from '$lib/server/tutor-notes/build';

interface LessonGenerationData {
	topic: string;
	dialect: string;
	level: CustomLevel;
	learningTopics?: string[];
	vocabularyWords?: string;
	/** The form's lesson length (2–5), now a word count; see WORDS_BY_LENGTH. */
	subLessonCount?: number;
	useReviewWordsOnly?: boolean;
	reviewWordsSource?: 'all' | 'due-for-review';
	reviewWords?: Array<{ arabic: string; english: string; transliteration: string }>;
	is_private?: boolean;
}

/** Builds a custom lesson in the V2 format (played in LessonPlayerV2) and saves it. */
export const POST: RequestHandler = async ({ request, locals }) => {
	// @ts-expect-error - auth property exists on locals at runtime
	const { sessionId, user } = (await locals?.auth?.validate()) || {};
	if (!sessionId || !user) {
		return error(401, { message: 'You must have an account to do that' });
	}

	const data = (await request.json()) as LessonGenerationData;
	const dialect = data.dialect || 'egyptian-arabic';
	const level: CustomLevel = ['beginner', 'intermediate', 'advanced'].includes(data.level) ? data.level : 'beginner';
	const requiredWords =
		data.useReviewWordsOnly && data.reviewWords?.length
			? data.reviewWords.map((w) => `${w.arabic} (${w.english})`)
			: (data.vocabularyWords ?? '')
					.split(/[\n,،;]+/)
					.map((w) => w.trim())
					.filter(Boolean);

	const lessonId = uuidv4();
	try {
		const { lesson, vocab } = await generateCustomLesson({
			lessonId,
			topic: data.topic || '',
			dialect,
			level,
			focusAreas: data.learningTopics ?? [],
			requiredWords,
			wordCount: WORDS_BY_LENGTH[data.subLessonCount ?? 3] ?? 12,
			variety: learnerVariety(locals, dialect)
		});

		const storage = await uploadLessonToStorage(lessonId, lesson);
		if (!storage.success) throw new Error(`Failed to upload lesson to storage: ${storage.error}`);

		const { error: insertError } = await supabase.from('generated_lesson').insert({
			id: lessonId,
			user_id: user.id,
			title: lesson.title,
			title_arabic: null,
			description: null,
			level,
			dialect,
			lesson_body: storage.fileKey!,
			sub_lesson_count: lesson.steps.length,
			estimated_duration: null,
			created_at: new Date().toISOString(),
			is_private: data.is_private === true
		});
		if (insertError) throw new Error(`Failed to save lesson: ${insertError.message}`);

		// The lesson's words join the learner's review deck; a failure here doesn't lose the lesson.
		await saveWords(user.id, dialect, vocab).catch((e) => console.error('[create-lesson] saving words failed:', e));
		await invalidateLessonCaches(lessonId, dialect);

		return json({ lessonId, success: true });
	} catch (e) {
		console.error('[create-lesson] failed:', e);
		return json({ error: e instanceof Error ? e.message : 'Failed to create lesson' }, { status: 500 });
	}
};
