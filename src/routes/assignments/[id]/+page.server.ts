import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getClassroomAccess, classroomUser } from '$lib/server/classroom/access';
import { getAssignment, getSession, getUserName, notify, updateAssignment } from '$lib/server/classroom/store';
import { getSessionChat } from '$lib/server/classroom/chat';
import { loadTutorLesson } from '$lib/helpers/lesson-file-helper';

async function studentAssignment(locals: unknown, id: string) {
	const user = classroomUser(locals);
	if (!user) redirect(303, `/login?next=${encodeURIComponent(`/assignments/${id}`)}`);
	const assignment = await getAssignment(id);
	const access = assignment ? await getClassroomAccess(user.id, assignment.classroom_student_id) : null;
	if (!assignment || !access || access.role !== 'student') error(404, 'Assignment not found');
	return { user, assignment, access };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { user, assignment, access } = await studentAssignment(locals, params.id);
	const session = await getSession(assignment.session_id);
	const lesson =
		assignment.kind === 'lesson' && session?.status === 'ready' && session.storage_path
			? await loadTutorLesson(session.storage_path)
			: null;
	const chat = assignment.kind === 'chat' ? await getSessionChat(user.id, assignment.session_id, assignment.created_at) : null;

	return {
		assignment: {
			id: assignment.id,
			kind: assignment.kind,
			title: assignment.title,
			status: assignment.status,
			payload: assignment.payload,
			result: assignment.result
		},
		session: session ? { id: session.id, title: session.title, dialect: session.dialect } : null,
		tutorName: (await getUserName(access.row.tutor_id)) || 'Your tutor',
		lesson,
		chatProgress: chat ? { messages: chat.studentMessages, wordsUsed: chat.wordsUsed } : null
	};
};

export const actions: Actions = {
	/** A chat assignment is done once the student has sent enough messages about the session. */
	finishChat: async ({ locals, params }) => {
		const { user, assignment, access } = await studentAssignment(locals, params.id);
		if (assignment.kind !== 'chat') return fail(400, { error: 'Not a chat assignment.' });
		const goal = Number(assignment.payload.goal) || 10;
		const chat = await getSessionChat(user.id, assignment.session_id, assignment.created_at);
		if (chat.studentMessages < goal) {
			return fail(400, { error: `Send ${goal - chat.studentMessages} more ${goal - chat.studentMessages === 1 ? 'message' : 'messages'} first.` });
		}
		const now = Date.now();
		await updateAssignment(assignment.id, {
			status: 'done',
			done_at: now,
			result: {
				score: Math.min(chat.studentMessages, goal),
				total: goal,
				items: [],
				wordsUsed: chat.wordsUsed,
				note: `${chat.studentMessages} messages`,
				seconds: Math.round((now - (assignment.started_at ?? assignment.created_at)) / 1000)
			}
		});
		await notify(access.row.tutor_id, 'assignment_done', assignment.id);
		return { done: true };
	}
};
