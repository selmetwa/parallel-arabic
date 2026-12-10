import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isSelectableDialect } from '$lib/constants/dialects';
import { isValidEmail } from '$lib/server/email';
import { isTutor, classroomUser } from '$lib/server/classroom/access';
import { createStudent, getStudentRow, listClass, setUserName, updateStudentRow } from '$lib/server/classroom/store';
import { sendClassInviteEmail } from '$lib/server/classroom/waitlist';

export const load: PageServerLoad = async ({ locals, parent }) => {
	const { tutor } = await parent();
	if (!tutor) return { students: [] };
	return { students: await listClass(tutor.id) };
};

function tutorOf(locals: unknown) {
	const user = classroomUser(locals);
	return user && isTutor(user) ? user : null;
}

/** A pending or joined student row owned by this tutor. */
async function ownStudent(tutorId: string, id: string) {
	const row = await getStudentRow(id);
	return row && row.tutor_id === tutorId && row.status !== 'removed' ? row : null;
}

export const actions: Actions = {
	setName: async ({ locals, request }) => {
		const tutor = tutorOf(locals);
		if (!tutor) return fail(403, { error: 'Tutor accounts only.' });
		const name = String((await request.formData()).get('name') ?? '').trim().slice(0, 80);
		if (!name) return fail(400, { error: 'Enter your name.' });
		await setUserName(tutor.id, name);
		return { saved: true };
	},

	addStudent: async ({ locals, request }) => {
		const tutor = tutorOf(locals);
		if (!tutor) return fail(403, { error: 'Tutor accounts only.' });
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim().slice(0, 80);
		const dialect = String(form.get('dialect') ?? '');
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		if (!name) return fail(400, { error: "Enter the student's name." });
		if (!isSelectableDialect(dialect)) return fail(400, { error: 'Pick a dialect.' });
		if (email && !isValidEmail(email)) return fail(400, { error: 'That email doesn’t look right.' });

		const row = await createStudent(tutor.id, { name, dialect, inviteEmail: email || null });
		let emailed = false;
		if (email) {
			try {
				await sendClassInviteEmail(email, tutor.name || 'Your tutor', row.invite_token);
				emailed = true;
			} catch (e) {
				console.error('[classroom] invite email failed:', e);
			}
		}
		return { added: { id: row.id, name: row.name, token: row.invite_token, emailed } };
	},

	sendInvite: async ({ locals, request }) => {
		const tutor = tutorOf(locals);
		if (!tutor) return fail(403, { error: 'Tutor accounts only.' });
		const form = await request.formData();
		const row = await ownStudent(tutor.id, String(form.get('id') ?? ''));
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		if (!row || row.status !== 'pending') return fail(404, { error: 'Invite not found.' });
		if (!isValidEmail(email)) return fail(400, { error: 'That email doesn’t look right.' });
		await updateStudentRow(row.id, { invite_email: email });
		try {
			await sendClassInviteEmail(email, tutor.name || 'Your tutor', row.invite_token);
		} catch (e) {
			console.error('[classroom] invite email failed:', e);
			return fail(500, { error: 'The email didn’t send. Copy the link instead.' });
		}
		return { sent: row.id };
	},

	removeStudent: async ({ locals, request }) => {
		const tutor = tutorOf(locals);
		if (!tutor) return fail(403, { error: 'Tutor accounts only.' });
		const row = await ownStudent(tutor.id, String((await request.formData()).get('id') ?? ''));
		if (!row) return fail(404, { error: 'Student not found.' });
		await updateStudentRow(row.id, { status: 'removed', removed_at: Date.now() });
		return { removed: row.id };
	}
};
