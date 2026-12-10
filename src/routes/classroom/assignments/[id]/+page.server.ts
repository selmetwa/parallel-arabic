import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { getAssignment, getSession } from '$lib/server/classroom/store';
import { getSessionChat } from '$lib/server/classroom/chat';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = classroomUser(locals);
	const assignment = await getAssignment(params.id);
	const access = assignment ? await getClassroomAccess(user?.id, assignment.classroom_student_id) : null;
	if (!assignment || !access || access.role !== 'tutor') error(404, 'Assignment not found');

	const session = await getSession(assignment.session_id);
	const chat =
		assignment.kind === 'chat' && access.row.student_id
			? await getSessionChat(access.row.student_id, assignment.session_id, assignment.created_at)
			: null;

	return {
		assignment: {
			id: assignment.id,
			kind: assignment.kind,
			title: assignment.title,
			status: assignment.status,
			note: (assignment.payload.note as string) || '',
			result: assignment.result,
			createdAt: assignment.created_at,
			doneAt: assignment.done_at
		},
		student: { id: access.row.id, name: access.row.name },
		session: session ? { id: session.id, title: session.title } : null,
		chat
	};
};
