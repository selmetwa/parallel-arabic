import { json } from '@sveltejs/kit';
import { waitUntil } from '@vercel/functions';
import { v4 as uuidv4 } from 'uuid';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { isSelectableDialect } from '$lib/constants/dialects';
import { buildAi } from '$lib/server/lesson-v2-generation';
import { readSource, SourceError } from '$lib/server/tutor-notes/read-source';
import { learnerVariety } from '$lib/server/learner-variety';
import { insertTutorLesson, listTutorLessons } from '$lib/server/tutor-notes/store';
import { describeFailure, runExtraction, type Stage } from '$lib/server/tutor-notes/run-extraction';
import { cleanTitle } from '$lib/helpers/tutor-notes-practice';

/** The learner's tutor lessons, newest first. */
export const GET: RequestHandler = async ({ locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	return json({ lessons: await listTutorLessons(auth.userId) });
};

/**
 * Reads pasted text (JSON `{ text, dialect }`) or an uploaded file (multipart `file`, `dialect`),
 * saves it, and returns the new id at once. Extraction runs as a job after the response;
 * the notes page polls the row until it is 'extracted' or 'failed'.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;

	let dialect: string;
	let title: string | null;
	let input: Parameters<typeof readSource>[1];
	if (request.headers.get('content-type')?.includes('multipart/form-data')) {
		const form = await request.formData();
		const file = form.get('file');
		dialect = String(form.get('dialect') ?? '');
		title = cleanTitle(form.get('title'));
		if (!(file instanceof File)) return json({ error: 'Attach a .docx or .pdf file.' }, { status: 400 });
		input = { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
	} else {
		const body = await request.json().catch(() => ({}));
		dialect = String(body.dialect ?? '');
		title = cleanTitle(body.title);
		input = { text: String(body.text ?? '') };
	}
	if (!isSelectableDialect(dialect)) return json({ error: 'Pick a dialect.' }, { status: 400 });

	let stage: Stage = 'reading';
	try {
		const notes = await readSource(buildAi(), input);

		const id = uuidv4();
		stage = 'saving';
		const now = Date.now();
		await insertTutorLesson({
			id,
			user_id: auth.userId,
			title: title ?? 'New notes',
			dialect,
			source_text: notes,
			extraction: { items: [], uncovered: [] },
			status: 'extracting',
			build_started_at: now,
			created_at: now
		});
		waitUntil(runExtraction(id, auth.userId, notes, dialect, learnerVariety(locals, dialect), !!title));
		return json({ id });
	} catch (e) {
		if (e instanceof SourceError) return json({ error: e.message }, { status: 400 });
		console.error(`[tutor-notes] failed while ${stage}:`, e);
		const { error, status } = describeFailure(e, stage, !('text' in input));
		return json({ error, stage, detail: e instanceof Error ? e.message : String(e) }, { status });
	}
};
