import { describe, expect, it } from 'vitest';
import { isClassroomPath, isClassroomStudentPath, isTutorAllowedPath } from './paths';

const q = (s = '') => new URLSearchParams(s);

describe('isTutorAllowedPath', () => {
	it('keeps tutors in Classroom, auth and legal pages', () => {
		for (const p of ['/classroom', '/classroom/students/x', '/api/classroom/sessions', '/auth/logout', '/login', '/privacy', '/for-tutors']) {
			expect(isTutorAllowedPath(p), p).toBe(true);
		}
	});
	it('sends tutors away from the learner app', () => {
		for (const p of ['/', '/notes', '/review', '/tutor', '/learn/game', '/classroomx', '/paywall']) {
			expect(isTutorAllowedPath(p), p).toBe(false);
		}
	});
});

describe('isClassroomPath', () => {
	it('matches only the classroom tree', () => {
		expect(isClassroomPath('/classroom')).toBe(true);
		expect(isClassroomPath('/classroom/join/abc')).toBe(true);
		expect(isClassroomPath('/classrooms')).toBe(false);
	});
});

describe('isClassroomStudentPath', () => {
	it('lets students reach free class work past the paywall', () => {
		expect(isClassroomStudentPath('/classroom/join/abc', q())).toBe(true);
		expect(isClassroomStudentPath('/assignments/1', q())).toBe(true);
		expect(isClassroomStudentPath('/notes/1', q())).toBe(true);
		expect(isClassroomStudentPath('/tutor', q('session=1'))).toBe(true);
	});
	it('leaves the rest of the app paywalled', () => {
		expect(isClassroomStudentPath('/tutor', q())).toBe(false);
		expect(isClassroomStudentPath('/', q())).toBe(false);
		expect(isClassroomStudentPath('/review', q())).toBe(false);
		expect(isClassroomStudentPath('/classroom', q())).toBe(false);
	});
});
