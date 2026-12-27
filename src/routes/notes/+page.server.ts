import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { listTutorLessons } from '$lib/server/tutor-notes/store';
import { classroomUser } from '$lib/server/classroom/access';
import { listClassesOfStudent, listSessions, listStudentAssignments } from '$lib/server/classroom/store';

export const load: PageServerLoad = async ({ parent, locals }) => {
	const { session, user, isSubscribed } = await parent();
	// Signed out: the page that explains Tutor Notes, with a way to sign up.
	if (!session || !user) throw redirect(302, '/features/tutor-notes');

	// Classroom: classes this learner joined, their sessions and the work their tutor assigned.
	const dbUserId = classroomUser(locals)?.id;
	const classes = dbUserId ? await listClassesOfStudent(dbUserId) : [];
	const [classSessions, assignments] = await Promise.all([
		Promise.all(classes.map((c) => listSessions(c.id))),
		dbUserId && classes.length ? listStudentAssignments(dbUserId) : Promise.resolve([])
	]);

	return {
		isSubscribed: Boolean(isSubscribed),
		lessons: isSubscribed ? await listTutorLessons(user.id) : [],
		classes: classes.map((c, i) => ({
			id: c.id,
			tutorName: c.tutorName,
			dialect: c.dialect,
			sessions: classSessions[i].map((s) => ({ id: s.id, title: s.title, date: s.session_date ?? s.created_at })),
			assignments: assignments
				.filter((a) => a.classroom_student_id === c.id)
				.map((a) => ({ id: a.id, kind: a.kind, title: a.title, status: a.status, score: a.result ? `${a.result.score}/${a.result.total}` : null }))
		}))
	};
};
