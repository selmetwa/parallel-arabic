import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { getSession, listAssignments } from '$lib/server/classroom/store';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = classroomUser(locals);
	const session = await getSession(params.id);
	const access = session ? await getClassroomAccess(user?.id, session.classroom_student_id) : null;
	if (!session || !access || access.role !== 'tutor') error(404, 'Session not found');

	return {
		session: {
			id: session.id,
			title: session.title,
			dialect: session.dialect,
			date: session.session_date ?? session.created_at,
			items: session.extraction.items,
			uncovered: session.extraction.uncovered,
			selection: session.selection,
			lessonStatus: session.status
		},
		student: { id: access.row.id, name: access.row.name, status: access.row.status },
		assignments: (await listAssignments(access.row.id, { sessionId: session.id })).map((a) => ({
			id: a.id,
			kind: a.kind,
			title: a.title,
			status: a.status,
			score: a.result ? `${a.result.score}/${a.result.total}` : null,
			createdAt: a.created_at
		}))
	};
};
