import type { PageServerLoad } from './$types';
import { supabase } from '$lib/supabaseClient';
import { classroomUser } from '$lib/server/classroom/access';

/** The tutor's notifications, newest first. Opening the page marks them read. */
export const load: PageServerLoad = async ({ locals }) => {
	const user = classroomUser(locals);
	if (!user) return { items: [] };
	const { data } = await supabase
		.from('classroom_notification')
		.select('id, kind, ref_id, read_at, created_at')
		.eq('user_id', user.id)
		.order('created_at', { ascending: false })
		.limit(50);
	const rows = data ?? [];

	const ids = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.ref_id as string);
	const [students, assignments, sessions] = await Promise.all([
		supabase.from('classroom_student').select('id, name').in('id', ids('student_joined')),
		supabase.from('classroom_assignment').select('id, title, classroom_student_id, result').in('id', ids('assignment_done')),
		supabase.from('tutor_lesson').select('id, title, classroom_student_id').in('id', ids('session_new'))
	]);
	const classIds = [
		...(assignments.data ?? []).map((a) => a.classroom_student_id),
		...(sessions.data ?? []).map((s) => s.classroom_student_id)
	];
	const { data: names } = await supabase.from('classroom_student').select('id, name').in('id', classIds);
	const nameOf = (id: string | null) => names?.find((n) => n.id === id)?.name ?? 'Your student';

	const items = rows.flatMap((r) => {
		if (r.kind === 'student_joined') {
			const s = students.data?.find((x) => x.id === r.ref_id);
			return s ? [{ id: r.id, unread: !r.read_at, at: r.created_at, text: `${s.name} joined your class`, href: `/classroom/students/${s.id}` }] : [];
		}
		if (r.kind === 'assignment_done') {
			const a = assignments.data?.find((x) => x.id === r.ref_id);
			const score = a?.result ? ` (${a.result.score}/${a.result.total})` : '';
			return a
				? [{ id: r.id, unread: !r.read_at, at: r.created_at, text: `${nameOf(a.classroom_student_id)} finished ${a.title}${score}`, href: `/classroom/assignments/${a.id}` }]
				: [];
		}
		if (r.kind === 'session_new') {
			const s = sessions.data?.find((x) => x.id === r.ref_id);
			return s
				? [{ id: r.id, unread: !r.read_at, at: r.created_at, text: `${nameOf(s.classroom_student_id)} uploaded class notes: ${s.title}`, href: `/classroom/sessions/${s.id}` }]
				: [];
		}
		return [];
	});

	if (rows.some((r) => !r.read_at)) {
		await supabase.from('classroom_notification').update({ read_at: Date.now() }).eq('user_id', user.id).is('read_at', null);
	}
	return { items };
};
