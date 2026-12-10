/** Classroom tables. Every call goes through the service client; callers check access first (access.ts). */
import { randomBytes } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '$lib/supabaseClient';
import type { TutorLessonRow } from '$lib/server/tutor-notes/store';
import type { AssignmentResult } from '$lib/classroom/metrics';

export type ClassroomStudentStatus = 'pending' | 'active' | 'removed';

export interface ClassroomStudentRow {
	id: string;
	tutor_id: string;
	student_id: string | null;
	name: string;
	dialect: string;
	invite_token: string;
	invite_email: string | null;
	status: ClassroomStudentStatus;
	created_at: number;
	joined_at: number | null;
	removed_at: number | null;
}

export interface ClassListEntry extends ClassroomStudentRow {
	sessionCount: number;
	lastSessionAt: number | null;
	openAssignments: number;
}

export function newInviteToken(): string {
	return randomBytes(24).toString('base64url');
}

export async function createStudent(tutorId: string, input: { name: string; dialect: string; inviteEmail: string | null }) {
	const row: ClassroomStudentRow = {
		id: uuidv4(),
		tutor_id: tutorId,
		student_id: null,
		name: input.name,
		dialect: input.dialect,
		invite_token: newInviteToken(),
		invite_email: input.inviteEmail,
		status: 'pending',
		created_at: Date.now(),
		joined_at: null,
		removed_at: null
	};
	const { error } = await supabase.from('classroom_student').insert(row);
	if (error) throw new Error(`Failed to add student: ${error.message}`);
	return row;
}

export async function getStudentRow(id: string): Promise<ClassroomStudentRow | null> {
	const { data } = await supabase.from('classroom_student').select('*').eq('id', id).maybeSingle();
	return (data as ClassroomStudentRow | null) ?? null;
}

export async function getStudentByToken(token: string): Promise<ClassroomStudentRow | null> {
	if (!token || token.length > 64) return null;
	const { data } = await supabase.from('classroom_student').select('*').eq('invite_token', token).maybeSingle();
	return (data as ClassroomStudentRow | null) ?? null;
}

export async function updateStudentRow(id: string, patch: Partial<ClassroomStudentRow>) {
	const { error } = await supabase.from('classroom_student').update(patch).eq('id', id);
	if (error) throw new Error(`Failed to update student: ${error.message}`);
}

/** The tutor's class list (removed students left out), with session and assignment counts. */
export async function listClass(tutorId: string): Promise<ClassListEntry[]> {
	const { data } = await supabase
		.from('classroom_student')
		.select('*')
		.eq('tutor_id', tutorId)
		.neq('status', 'removed')
		.order('created_at', { ascending: false });
	const rows = (data as ClassroomStudentRow[] | null) ?? [];
	if (!rows.length) return [];

	const ids = rows.map((r) => r.id);
	const [{ data: sessions }, { data: open }] = await Promise.all([
		supabase.from('tutor_lesson').select('classroom_student_id, session_date, created_at').in('classroom_student_id', ids),
		supabase.from('classroom_assignment').select('classroom_student_id').in('classroom_student_id', ids).neq('status', 'done')
	]);

	return rows.map((r) => {
		const mine = (sessions ?? []).filter((s) => s.classroom_student_id === r.id);
		const dates = mine.map((s) => s.session_date ?? s.created_at);
		return {
			...r,
			sessionCount: mine.length,
			lastSessionAt: dates.length ? Math.max(...dates) : null,
			openAssignments: (open ?? []).filter((a) => a.classroom_student_id === r.id).length
		};
	});
}

/** Classes a learner has joined, with the tutor's name. */
export async function listClassesOfStudent(studentId: string) {
	const { data } = await supabase
		.from('classroom_student')
		.select('id, tutor_id, dialect, joined_at')
		.eq('student_id', studentId)
		.eq('status', 'active');
	const rows = (data as Pick<ClassroomStudentRow, 'id' | 'tutor_id' | 'dialect' | 'joined_at'>[] | null) ?? [];
	if (!rows.length) return [];
	const { data: tutors } = await supabase
		.from('user')
		.select('id, name')
		.in('id', rows.map((r) => r.tutor_id));
	return rows.map((r) => {
		const t = (tutors ?? []).find((u) => u.id === r.tutor_id);
		return { ...r, tutorName: t?.name || 'Your tutor' };
	});
}

export async function getUserName(userId: string): Promise<string | null> {
	const { data } = await supabase.from('user').select('name').eq('id', userId).maybeSingle();
	return (data?.name as string | null) ?? null;
}

export async function setUserName(userId: string, name: string) {
	const { error } = await supabase.from('user').update({ name }).eq('id', userId);
	if (error) throw new Error(`Failed to save your name: ${error.message}`);
}

export async function notify(userId: string, kind: string, refId: string) {
	const { error } = await supabase
		.from('classroom_notification')
		.insert({ id: uuidv4(), user_id: userId, kind, ref_id: refId, created_at: Date.now() });
	if (error) console.error('[classroom] notification failed:', error);
}

// ── Sessions: tutor_lesson rows that belong to a class ───────────────────────

export interface SessionRow extends TutorLessonRow {
	classroom_student_id: string | null;
	uploaded_by: string | null;
	session_date: number | null;
}

export type SessionSummary = Pick<
	SessionRow,
	'id' | 'title' | 'status' | 'selection' | 'word_count' | 'step_count' | 'created_at' | 'session_date' | 'uploaded_by' | 'extraction'
>;

/** One session, unscoped: check access to its classroom_student_id before using it. */
export async function getSession(id: string): Promise<SessionRow | null> {
	const { data } = await supabase.from('tutor_lesson').select('*').eq('id', id).maybeSingle();
	return (data as SessionRow | null) ?? null;
}

/** A class's sessions, newest class first. */
export async function listSessions(classroomStudentId: string): Promise<SessionSummary[]> {
	const { data, error } = await supabase
		.from('tutor_lesson')
		.select('id, title, status, selection, word_count, step_count, created_at, session_date, uploaded_by, extraction')
		.eq('classroom_student_id', classroomStudentId)
		.order('created_at', { ascending: false });
	if (error) console.error('[classroom] sessions failed:', error);
	const rows = (data as SessionSummary[] | null) ?? [];
	return rows.sort((a, b) => (b.session_date ?? b.created_at) - (a.session_date ?? a.created_at));
}

export async function updateSession(id: string, patch: Partial<SessionRow>) {
	const { error } = await supabase.from('tutor_lesson').update(patch).eq('id', id);
	if (error) throw new Error(`Failed to update the session: ${error.message}`);
}

/** When a student joins, their class's sessions become theirs too. */
export async function attachSessionsToStudent(classroomStudentId: string, studentId: string) {
	const { error } = await supabase
		.from('tutor_lesson')
		.update({ user_id: studentId })
		.eq('classroom_student_id', classroomStudentId);
	if (error) throw new Error(`Failed to attach sessions: ${error.message}`);
}

export async function insertSession(row: {
	id: string;
	user_id: string | null;
	title: string;
	dialect: string;
	source_text: string;
	extraction: TutorLessonRow['extraction'];
	classroom_student_id: string;
	uploaded_by: string;
	session_date: number;
}) {
	const { error } = await supabase
		.from('tutor_lesson')
		.insert({ ...row, status: 'extracted', created_at: Date.now() });
	if (error) throw new Error(`Failed to save the session: ${error.message}`);
}

export async function deleteSession(id: string) {
	const { error } = await supabase.from('tutor_lesson').delete().eq('id', id);
	if (error) throw new Error(`Failed to delete the session: ${error.message}`);
}

// ── Assignments ─────────────────────────────────────────────────────────────

export type AssignmentKind = 'lesson' | 'sentences' | 'game' | 'speaking' | 'story' | 'chat';
export type AssignmentStatus = 'assigned' | 'in_progress' | 'done';

export interface AssignmentRow {
	id: string;
	classroom_student_id: string;
	session_id: string;
	kind: AssignmentKind;
	title: string;
	payload: Record<string, unknown>;
	status: AssignmentStatus;
	result: AssignmentResult | null;
	created_at: number;
	started_at: number | null;
	done_at: number | null;
}

export async function insertAssignment(row: Omit<AssignmentRow, 'status' | 'result' | 'started_at' | 'done_at'>) {
	const { error } = await supabase.from('classroom_assignment').insert(row);
	if (error) throw new Error(`Failed to save the assignment: ${error.message}`);
}

export async function getAssignment(id: string): Promise<AssignmentRow | null> {
	const { data } = await supabase.from('classroom_assignment').select('*').eq('id', id).maybeSingle();
	return (data as AssignmentRow | null) ?? null;
}

export async function updateAssignment(id: string, patch: Partial<AssignmentRow>) {
	const { error } = await supabase.from('classroom_assignment').update(patch).eq('id', id);
	if (error) throw new Error(`Failed to update the assignment: ${error.message}`);
}

/** A class's assignments, newest first. Leaves out the generated payload unless asked. */
export async function listAssignments(classroomStudentId: string, opts: { sessionId?: string } = {}) {
	let q = supabase
		.from('classroom_assignment')
		.select('id, classroom_student_id, session_id, kind, title, status, result, created_at, started_at, done_at')
		.eq('classroom_student_id', classroomStudentId)
		.order('created_at', { ascending: false });
	if (opts.sessionId) q = q.eq('session_id', opts.sessionId);
	const { data } = await q;
	return (data as Omit<AssignmentRow, 'payload'>[] | null) ?? [];
}

/** A learner's work from every class they're in, open work first. */
export async function listStudentAssignments(studentId: string) {
	const { data: classes } = await supabase
		.from('classroom_student')
		.select('id, tutor_id')
		.eq('student_id', studentId)
		.eq('status', 'active');
	const ids = (classes ?? []).map((c) => c.id as string);
	if (!ids.length) return [];
	const { data } = await supabase
		.from('classroom_assignment')
		.select('id, classroom_student_id, session_id, kind, title, status, created_at, done_at, result')
		.in('classroom_student_id', ids)
		.order('created_at', { ascending: false });
	const rows = (data as Omit<AssignmentRow, 'payload' | 'started_at'>[] | null) ?? [];
	return rows.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'));
}

/**
 * Class work is free: a student in an active class, or a tutor, gets the
 * paid extras it needs (audio, speech-to-text) without a subscription.
 */
export async function hasClassroomAccess(userId: string): Promise<boolean> {
	const { count } = await supabase
		.from('classroom_student')
		.select('id', { head: true, count: 'exact' })
		.or(`and(student_id.eq.${userId},status.eq.active),tutor_id.eq.${userId}`);
	return (count ?? 0) > 0;
}
