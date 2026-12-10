import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isTutor, classroomUser } from '$lib/server/classroom/access';
import {
	attachSessionsToStudent,
	getStudentByToken,
	getUserName,
	listSessions,
	notify,
	updateStudentRow
} from '$lib/server/classroom/store';
import { saveWords } from '$lib/server/tutor-notes/build';
import { selectedVocab } from '$lib/server/tutor-notes/prepare';

type JoinState = 'invalid' | 'tutorAccount' | 'loggedOut' | 'consent' | 'member';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const row = await getStudentByToken(params.token);
	const user = classroomUser(locals);
	const valid = row && (row.status === 'pending' || (row.status === 'active' && row.student_id === user?.id));
	if (!row || !valid) return { state: 'invalid' as JoinState, tutorName: null, dialect: null, next: url.pathname };

	const tutorName = (await getUserName(row.tutor_id)) || 'Your tutor';
	let state: JoinState = 'consent';
	if (!user) state = 'loggedOut';
	else if (isTutor(user)) state = 'tutorAccount';
	else if (row.status === 'active') state = 'member';
	return { state, tutorName, dialect: row.dialect, next: url.pathname };
};

export const actions: Actions = {
	join: async ({ locals, params }) => {
		const user = classroomUser(locals);
		if (!user) return fail(401, { error: 'Log in to join.' });
		if (isTutor(user)) return fail(403, { error: 'Tutor accounts can’t join a class.' });
		const row = await getStudentByToken(params.token);
		if (!row || row.status !== 'pending') return fail(404, { error: 'This invite has already been used or removed.' });

		await updateStudentRow(row.id, { student_id: user.id, status: 'active', joined_at: Date.now() });
		await attachSessionsToStudent(row.id, user.id);

		// Words from sessions uploaded before they joined go into their review deck now.
		const sessions = await listSessions(row.id);
		for (const s of sessions) {
			if (!s.selection?.length) continue;
			await saveWords(user.id, row.dialect, selectedVocab(s.extraction.items, s.selection)).catch((e) =>
				console.error('[classroom] saving words on join failed:', e)
			);
		}
		await notify(row.tutor_id, 'student_joined', row.id);
		redirect(303, '/notes');
	}
};
