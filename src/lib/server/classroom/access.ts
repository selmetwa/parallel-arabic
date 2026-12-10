/** Who may see what in Classroom. */
import { json } from '@sveltejs/kit';
import { getStudentRow, type ClassroomStudentRow } from './store';
import { classroomEnabledFor } from '$lib/constants/feature-flags';

/** The DB user row hooks.server.ts puts on locals. */
export interface LocalsUser {
	id: string;
	email?: string | null;
	name?: string | null;
	account_type?: string | null;
}

export function localsUser(locals: unknown): LocalsUser | null {
	return ((locals as { user?: LocalsUser | null }).user ?? null) as LocalsUser | null;
}

/** The signed-in user, only while Classroom is on for them (feature flag). */
export function classroomUser(locals: unknown): LocalsUser | null {
	const user = localsUser(locals);
	return user && classroomEnabledFor(user.email) ? user : null;
}

export function isTutor(user: LocalsUser | null | undefined): boolean {
	return user?.account_type === 'tutor';
}

/** For API routes: the signed-in tutor, or the 401/403 to send. */
export function requireTutor(locals: unknown): { user: LocalsUser } | { error: Response } {
	const user = localsUser(locals);
	if (!user) return { error: json({ error: 'Unauthorized' }, { status: 401 }) };
	if (!classroomEnabledFor(user.email) || !isTutor(user)) {
		return { error: json({ error: 'Tutor accounts only.' }, { status: 403 }) };
	}
	return { user };
}

export type ClassroomRole = 'tutor' | 'student';

/**
 * Pure rule, used by `getClassroomAccess`: the tutor who owns the row always
 * has access; the student only while they're an active member.
 */
export function roleFor(row: Pick<ClassroomStudentRow, 'tutor_id' | 'student_id' | 'status'>, userId: string): ClassroomRole | null {
	if (row.tutor_id === userId) return 'tutor';
	if (row.student_id === userId && row.status === 'active') return 'student';
	return null;
}

export async function getClassroomAccess(
	userId: string | null | undefined,
	classroomStudentId: string | null | undefined
): Promise<{ row: ClassroomStudentRow; role: ClassroomRole } | null> {
	if (!userId || !classroomStudentId) return null;
	const row = await getStudentRow(classroomStudentId);
	if (!row) return null;
	const role = roleFor(row, userId);
	return role ? { row, role } : null;
}
