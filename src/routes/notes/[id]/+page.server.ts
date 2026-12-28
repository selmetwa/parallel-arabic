import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getTutorLesson, listTutorLessonParts } from '$lib/server/tutor-notes/store';
import { loadTutorLesson } from '$lib/helpers/lesson-file-helper';
import { getSession } from '$lib/server/classroom/store';
import { reviewStatus } from '$lib/server/tutor-notes/words';
import { noteWords } from '$lib/helpers/tutor-notes-practice';

export const load: PageServerLoad = async ({ params, parent }) => {
	const { session, user, isSubscribed } = await parent();
	if (!session || !user) throw redirect(302, '/login');

	// Class sessions (from Classroom) have their own page, free for the class's student.
	const classSession = await getSession(params.id);
	if (classSession?.classroom_student_id) throw redirect(303, `/notes/class/${params.id}`);

	if (!isSubscribed) throw redirect(302, '/notes');

	const row = await getTutorLesson(params.id, user.id);
	if (!row) throw error(404, 'Not found');

	const lesson = row.status === 'ready' && row.storage_path ? await loadTutorLesson(row.storage_path) : null;
	const resumeStep = lesson ? Math.min(row.last_step ?? 0, lesson.steps.length - 1) : 0;
	// Notes split into several lessons: every part, in order, for "Lesson 2 of 3" and the next link.
	const parts = row.extraction.parts ? await listTutorLessonParts(row.extraction.parts, user.id) : [];

	// Practice beyond the lesson works once there are words: after reading, built or not.
	const words = noteWords(row.extraction.items, row.selection);
	const practice = row.extraction.practice;
	const lastQuiz = [...(practice?.results ?? [])].reverse().find((r) => r.kind === 'quiz') ?? null;

	return {
		practice: {
			wordCount: words.length,
			review: await reviewStatus(user.id, words.map((w) => w.arabic)),
			hasStory: !!practice?.story?.id,
			lastQuiz: lastQuiz ? { score: lastQuiz.score, total: lastQuiz.total, at: lastQuiz.at } : null
		},
		note: {
			id: row.id,
			title: row.title,
			dialect: row.dialect,
			status: row.status,
			error: row.error,
			items: row.extraction.items,
			uncovered: row.extraction.uncovered,
			mode: row.extraction.mode ?? null,
			selection: row.selection,
			wordCount: row.word_count,
			stepCount: row.step_count,
			buildStartedAt: row.build_started_at
		},
		parts,
		lesson,
		resumeStep
	};
};
