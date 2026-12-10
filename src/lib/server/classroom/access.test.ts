import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabaseClient', () => ({ supabase: {} }));

const { roleFor, requireTutor } = await import('./access');

const row = (status: 'pending' | 'active' | 'removed', student_id: string | null = 'stu') => ({
	tutor_id: 'tut',
	student_id,
	status
});

describe('roleFor', () => {
	it('gives the owning tutor access in every state', () => {
		for (const s of ['pending', 'active', 'removed'] as const) expect(roleFor(row(s), 'tut')).toBe('tutor');
	});
	it('gives the student access only while active', () => {
		expect(roleFor(row('active'), 'stu')).toBe('student');
		expect(roleFor(row('removed'), 'stu')).toBeNull();
		expect(roleFor(row('pending', null), 'stu')).toBeNull();
	});
	it('refuses anyone else', () => {
		expect(roleFor(row('active'), 'other')).toBeNull();
	});
});

describe('requireTutor', () => {
	it('401s when signed out and 403s for learners', () => {
		const out = requireTutor({ user: null });
		expect('error' in out && out.error.status).toBe(401);
		const learner = requireTutor({ user: { id: 'u', email: 'selmetwa@gmail.com', account_type: 'learner' } });
		expect('error' in learner && learner.error.status).toBe(403);
		const tutor = requireTutor({ user: { id: 'u', email: 'selmetwa@gmail.com', account_type: 'tutor' } });
		expect('user' in tutor && tutor.user.id).toBe('u');
	});
	it('403s a tutor outside the feature flag list', () => {
		const tutor = requireTutor({ user: { id: 'u', email: 'someone@example.com', account_type: 'tutor' } });
		expect('error' in tutor && tutor.error.status).toBe(403);
	});
});
