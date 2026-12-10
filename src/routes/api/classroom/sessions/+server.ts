import { json } from '@sveltejs/kit';
import { v4 as uuidv4 } from 'uuid';
import type { RequestHandler } from './$types';
import { buildAi } from '$lib/server/lesson-v2-generation';
import { readSource, SourceError } from '$lib/server/tutor-notes/read-source';
import { extractNotes } from '$lib/server/tutor-notes/extract';
import { lessonTitle } from '$lib/server/tutor-notes/prepare';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { capMessage, tutorHasCapacity } from '$lib/server/classroom/cap';
import { insertSession, notify } from '$lib/server/classroom/store';

/**
 * Uploads one class's notes for a student: pasted text (JSON `{ text, classroomStudentId, sessionDate }`)
 * or a file (multipart `file`, `classroomStudentId`, `sessionDate`). Either the tutor or the student can.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const user = classroomUser(locals);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	let classroomStudentId: string;
	let sessionDate: number;
	let input: Parameters<typeof readSource>[1];
	if (request.headers.get('content-type')?.includes('multipart/form-data')) {
		const form = await request.formData();
		const file = form.get('file');
		classroomStudentId = String(form.get('classroomStudentId') ?? '');
		sessionDate = Number(form.get('sessionDate')) || Date.now();
		if (!(file instanceof File)) return json({ error: 'Attach a .docx, .pdf or photo.' }, { status: 400 });
		input = { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
	} else {
		const body = await request.json().catch(() => ({}));
		classroomStudentId = String(body.classroomStudentId ?? '');
		sessionDate = Number(body.sessionDate) || Date.now();
		input = { text: String(body.text ?? '') };
	}

	const access = await getClassroomAccess(user.id, classroomStudentId);
	if (!access || access.row.status === 'removed') return json({ error: 'Not found' }, { status: 404 });
	if (!(await tutorHasCapacity(user.id))) return json({ error: capMessage() }, { status: 429 });

	try {
		const ai = buildAi();
		const notes = await readSource(ai, input);
		const extraction = await extractNotes(ai, notes, access.row.dialect);
		if (!extraction.items.some((i) => i.kind === 'vocab')) {
			return json({ error: "We couldn't find any vocabulary in those notes." }, { status: 422 });
		}

		const id = uuidv4();
		await insertSession({
			id,
			user_id: access.row.student_id,
			title: lessonTitle(extraction.items),
			dialect: access.row.dialect,
			source_text: notes,
			extraction,
			classroom_student_id: access.row.id,
			uploaded_by: user.id,
			session_date: sessionDate
		});
		if (access.role === 'student') await notify(access.row.tutor_id, 'session_new', id);
		return json({ id });
	} catch (e) {
		if (e instanceof SourceError) return json({ error: e.message }, { status: 400 });
		console.error('[classroom] session upload failed:', e);
		return json({ error: 'Something went wrong reading the notes. Try again.' }, { status: 500 });
	}
};
