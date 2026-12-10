/**
 * Tutors are free, so what they can generate is capped: session uploads
 * (an extraction each) plus assignments, per rolling 24 hours.
 */
import { supabase } from '$lib/supabaseClient';

export const DAILY_GENERATIONS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function capMessage() {
	return `You've reached today's limit of ${DAILY_GENERATIONS} uploads and assignments. It resets within 24 hours.`;
}

/** Pure: whether one more generation fits. */
export function withinCap(usedToday: number, limit = DAILY_GENERATIONS) {
	return usedToday < limit;
}

/** How many sessions and assignments this tutor created in the last 24 hours. */
export async function generationsToday(tutorId: string, now = Date.now()): Promise<number> {
	const since = now - DAY_MS;
	const { data: classes } = await supabase.from('classroom_student').select('id').eq('tutor_id', tutorId);
	const ids = (classes ?? []).map((c) => c.id as string);
	if (!ids.length) return 0;
	const [sessions, assignments] = await Promise.all([
		supabase
			.from('tutor_lesson')
			.select('id', { head: true, count: 'exact' })
			.eq('uploaded_by', tutorId)
			.gte('created_at', since),
		supabase
			.from('classroom_assignment')
			.select('id', { head: true, count: 'exact' })
			.in('classroom_student_id', ids)
			.gte('created_at', since)
	]);
	return (sessions.count ?? 0) + (assignments.count ?? 0);
}

export async function tutorHasCapacity(tutorId: string) {
	return withinCap(await generationsToday(tutorId));
}
