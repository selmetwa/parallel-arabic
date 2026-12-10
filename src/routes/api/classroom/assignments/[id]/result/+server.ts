import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { getAssignment, notify, updateAssignment } from '$lib/server/classroom/store';
import { cleanResult } from '$lib/classroom/result';

async function own(locals: unknown, id: string) {
	const user = classroomUser(locals);
	if (!user) return { ok: false as const, denied: json({ error: 'Unauthorized' }, { status: 401 }) };
	const assignment = await getAssignment(id);
	const access = assignment ? await getClassroomAccess(user.id, assignment.classroom_student_id) : null;
	if (!assignment || !access || access.role !== 'student') return { ok: false as const, denied: json({ error: 'Not found' }, { status: 404 }) };
	return { ok: true as const, assignment, access };
}

/** Marks the assignment started (first open). */
export const PATCH: RequestHandler = async ({ params, locals }) => {
	const ctx = await own(locals, params.id);
	if (!ctx.ok) return ctx.denied;
	if (ctx.assignment.status === 'assigned') {
		await updateAssignment(ctx.assignment.id, { status: 'in_progress', started_at: Date.now() });
	}
	return json({ ok: true });
};

/** Saves the graded result and tells the tutor. Doing it again replaces the result. */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const ctx = await own(locals, params.id);
	if (!ctx.ok) return ctx.denied;
	const result = cleanResult(await request.json().catch(() => null));
	if (!result) return json({ error: 'Invalid result' }, { status: 400 });

	const now = Date.now();
	const started = ctx.assignment.started_at ?? now;
	await updateAssignment(ctx.assignment.id, {
		status: 'done',
		done_at: now,
		result: { ...result, seconds: Math.round((now - started) / 1000) }
	});
	await notify(ctx.access.row.tutor_id, 'assignment_done', ctx.assignment.id);
	return json({ ok: true });
};
