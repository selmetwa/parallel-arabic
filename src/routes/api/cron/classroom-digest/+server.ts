import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { recordCronRun } from '$lib/server/health-checks';
import { supabase } from '$lib/supabaseClient';
import { sendBrandedEmail } from '$lib/server/email';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Once a day, emails each tutor what happened in their class: students who
 * joined and work that was finished. Only tutors with unread notifications
 * from the last day get one.
 */
export const GET: RequestHandler = async ({ request }) => {
	const cronSecret = process.env.CRON_SECRET;
	if (cronSecret && request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const since = Date.now() - DAY_MS;
	const { data: notes, error } = await supabase
		.from('classroom_notification')
		.select('user_id, kind')
		.is('read_at', null)
		.gte('created_at', since);
	if (error) return json({ error: error.message }, { status: 500 });

	const byTutor = new Map<string, { joined: number; done: number; uploads: number }>();
	for (const n of notes ?? []) {
		const c = byTutor.get(n.user_id) ?? { joined: 0, done: 0, uploads: 0 };
		if (n.kind === 'student_joined') c.joined++;
		else if (n.kind === 'assignment_done') c.done++;
		else if (n.kind === 'session_new') c.uploads++;
		byTutor.set(n.user_id, c);
	}
	if (!byTutor.size) {
		await recordCronRun('classroom-digest');
		return json({ sent: 0 });
	}

	const { data: tutors } = await supabase
		.from('user')
		.select('id, email, email_notifications_enabled')
		.in('id', [...byTutor.keys()])
		.eq('account_type', 'tutor');

	let sent = 0;
	for (const t of tutors ?? []) {
		if (!t.email || t.email_notifications_enabled === false) continue;
		const c = byTutor.get(t.id)!;
		const stats = [
			c.joined && `${c.joined} ${c.joined === 1 ? 'student' : 'students'} joined your class`,
			c.done && `${c.done} ${c.done === 1 ? 'assignment' : 'assignments'} finished`,
			c.uploads && `${c.uploads} class ${c.uploads === 1 ? 'doc' : 'docs'} uploaded by students`
		].filter((x): x is string => !!x);
		try {
			await sendBrandedEmail(t.email, {
				subject: 'Your class today on Parallel Arabic',
				heading: 'Your class today',
				paragraphs: ['Here is what happened in Classroom in the last day:', 'Open Classroom to see the answers and plan your next session.'],
				stats,
				cta: { label: 'Open Classroom', path: '/classroom/inbox' }
			});
			sent++;
		} catch (e) {
			console.error('[classroom-digest] email failed:', e);
		}
	}

	await recordCronRun('classroom-digest');
	return json({ sent });
};
