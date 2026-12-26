import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { BUILD_TIMEOUT_MS, getTutorLesson, updateTutorLesson } from '$lib/server/tutor-notes/store';
import {
	buildTutorLesson,
	keptWordCount,
	MAX_TOTAL_WORDS,
	splitTutorLesson
} from '$lib/server/tutor-notes/build';
import { learnerVariety } from '$lib/server/learner-variety';
import { DEFAULT_TUTOR_LESSON_MODE, isTutorLessonMode } from '$lib/constants/tutor-lesson-modes';

/**
 * Builds the lesson from the kept items: `{ selection: number[], mode?: 'quick' | 'comprehensive' }`
 * (selection indexes into extraction.items). Without a selection it uses the stored one, which is how a
 * lesson split off from a bigger selection builds when it's opened.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const row = await getTutorLesson(params.id, auth.userId);
	if (!row) return json({ error: 'Not found' }, { status: 404 });

	const stillBuilding =
		row.status === 'building' && row.build_started_at && Date.now() - row.build_started_at < BUILD_TIMEOUT_MS;
	if (row.status === 'ready' || stillBuilding) return json({ error: 'This lesson is already built.' }, { status: 409 });

	const body = await request.json().catch(() => ({}));
	const count = row.extraction.items.length;
	const selection: number[] = Array.isArray(body.selection)
		? [...new Set<number>(body.selection.filter((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < count))]
		: (row.selection ?? []);
	if (keptWordCount(row, selection) > MAX_TOTAL_WORDS) {
		return json({ error: `Pick at most ${MAX_TOTAL_WORDS} words.` }, { status: 400 });
	}

	// A part split off an earlier build sends no mode and keeps that build's.
	const mode = isTutorLessonMode(body.mode) ? body.mode : (row.extraction.mode ?? DEFAULT_TUTOR_LESSON_MODE);
	const extraction = { ...row.extraction, mode };

	await updateTutorLesson(row.id, auth.userId, { status: 'building', selection, extraction, error: null, build_started_at: Date.now() });

	try {
		// More words than one lesson of this mode holds: this row becomes lesson 1 and the rest wait as their own rows.
		const part = await splitTutorLesson({ ...row, extraction, selection }, selection);
		const { storagePath, wordCount, stepCount } = await buildTutorLesson(part, part.selection ?? selection, learnerVariety(locals, row.dialect));
		await updateTutorLesson(row.id, auth.userId, {
			status: 'ready',
			storage_path: storagePath,
			word_count: wordCount,
			step_count: stepCount
		});
		return json({ status: 'ready', wordCount, stepCount });
	} catch (e) {
		console.error('[tutor-notes] build failed:', e);
		const message = e instanceof Error ? e.message : 'Building the lesson failed.';
		await updateTutorLesson(row.id, auth.userId, { status: 'failed', error: message });
		return json({ status: 'failed', error: message }, { status: 500 });
	}
};
