import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { getTutorLesson, updateTutorLesson } from '$lib/server/tutor-notes/store';
import { saveWords } from '$lib/server/tutor-notes/build';
import { selectedVocab } from '$lib/server/tutor-notes/prepare';

/**
 * Puts the ticked words into the review deck without building a lesson:
 * `{ selection: number[] }`. The selection is kept, so games, the quiz and the
 * story use the same words. Words already in the deck are skipped.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const row = await getTutorLesson(params.id, auth.userId);
	if (!row) return json({ error: 'Not found' }, { status: 404 });

	const body = await request.json().catch(() => ({}));
	const count = row.extraction.items.length;
	if (!Array.isArray(body.selection)) return json({ error: 'Pick some words.' }, { status: 400 });
	const selection = [
		...new Set<number>(
			body.selection.filter((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < count)
		)
	];
	const vocab = selectedVocab(row.extraction.items, selection);
	if (!vocab.length) return json({ error: 'Pick some words.' }, { status: 400 });

	try {
		await saveWords(auth.userId, row.dialect, vocab);
		if (row.status !== 'ready') await updateTutorLesson(row.id, auth.userId, { selection });
	} catch (e) {
		console.error('[tutor-notes] save words failed:', e);
		return json({ error: "Couldn't add the words. Try again." }, { status: 500 });
	}
	return json({ saved: vocab.length });
};
