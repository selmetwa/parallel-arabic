import { json } from '@sveltejs/kit';
import { waitUntil } from '@vercel/functions';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { learnerVariety } from '$lib/server/learner-variety';
import { BUILD_TIMEOUT_MS, getTutorLesson, updateTutorLesson } from '$lib/server/tutor-notes/store';
import { runExtraction } from '$lib/server/tutor-notes/run-extraction';

/** Re-runs extraction on the saved notes after it failed or stalled, without re-uploading. */
export const POST: RequestHandler = async ({ params, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const row = await getTutorLesson(params.id, auth.userId);
	if (!row) return json({ error: 'Not found' }, { status: 404 });

	const stillRunning =
		row.status === 'extracting' && !!row.build_started_at && Date.now() - row.build_started_at < BUILD_TIMEOUT_MS;
	if (row.extraction.items.length || stillRunning) {
		return json({ error: 'These notes have already been read.' }, { status: 409 });
	}

	await updateTutorLesson(row.id, auth.userId, { status: 'extracting', error: null, build_started_at: Date.now() });
	waitUntil(
		runExtraction(row.id, auth.userId, row.source_text, row.dialect, learnerVariety(locals, row.dialect), row.title !== 'New notes')
	);
	return json({ status: 'extracting' });
};
