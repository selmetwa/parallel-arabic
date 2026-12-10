import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { getSession, getUserName, listAssignments } from '$lib/server/classroom/store';

/** A class session for its student: the lesson sheet, the work assigned from it and the chat. */
export const load: PageServerLoad = async ({ locals, params }) => {
	const user = classroomUser(locals);
	if (!user) redirect(302, `/login?next=${encodeURIComponent(`/notes/class/${params.id}`)}`);
	const session = await getSession(params.id);
	const access = session ? await getClassroomAccess(user.id, session.classroom_student_id) : null;
	if (!session || !access || access.role !== 'student') error(404, 'Not found');

	return {
		session: {
			id: session.id,
			title: session.title,
			dialect: session.dialect,
			date: session.session_date ?? session.created_at,
			items: session.extraction.items,
			uncovered: session.extraction.uncovered,
			selection: session.selection,
			uploadedByMe: session.uploaded_by === user.id
		},
		tutorName: (await getUserName(access.row.tutor_id)) || 'Your tutor',
		assignments: (await listAssignments(access.row.id, { sessionId: session.id })).map((a) => ({
			id: a.id,
			kind: a.kind,
			status: a.status,
			score: a.result ? `${a.result.score}/${a.result.total}` : null
		}))
	};
};
