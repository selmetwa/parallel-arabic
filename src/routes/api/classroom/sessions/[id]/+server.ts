import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { deleteSession, getSession, updateSession } from '$lib/server/classroom/store';
import { saveWords } from '$lib/server/tutor-notes/build';
import { selectedVocab } from '$lib/server/tutor-notes/prepare';

async function load(locals: unknown, id: string) {
	const user = classroomUser(locals);
	if (!user) return { ok: false as const, denied: json({ error: 'Unauthorized' }, { status: 401 }) };
	const session = await getSession(id);
	const access = session ? await getClassroomAccess(user.id, session.classroom_student_id) : null;
	if (!session || !access) return { ok: false as const, denied: json({ error: 'Not found' }, { status: 404 }) };
	return { ok: true as const, user, session, access };
}

/** Saves what to keep (`selection`), the title or the class date. */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const ctx = await load(locals, params.id);
	if (!ctx.ok) return ctx.denied;
	const { session, access } = ctx;
	const body = await request.json().catch(() => ({}));
	const patch: Parameters<typeof updateSession>[1] = {};

	if (body.selection !== undefined) {
		const n = session.extraction.items.length;
		const selection = Array.isArray(body.selection) ? body.selection : null;
		if (!selection || !selection.every((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n)) {
			return json({ error: 'Invalid selection' }, { status: 400 });
		}
		patch.selection = [...new Set<number>(selection)].sort((a, b) => a - b);
		patch.word_count = selectedVocab(session.extraction.items, patch.selection).length;
	}
	if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
	if (Number.isFinite(body.sessionDate)) patch.session_date = Number(body.sessionDate);

	await updateSession(session.id, patch);
	// The kept words go into the student's review deck once they've joined.
	if (patch.selection && access.row.student_id) {
		await saveWords(access.row.student_id, session.dialect, selectedVocab(session.extraction.items, patch.selection)).catch((e) =>
			console.error('[classroom] saving words failed:', e)
		);
	}
	return json({ ok: true });
};

/** The tutor, or whoever uploaded it, can delete a session. */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	const ctx = await load(locals, params.id);
	if (!ctx.ok) return ctx.denied;
	if (ctx.access.role !== 'tutor' && ctx.session.uploaded_by !== ctx.user.id) {
		return json({ error: 'Only your tutor can delete this session.' }, { status: 403 });
	}
	await deleteSession(ctx.session.id);
	return json({ ok: true });
};
