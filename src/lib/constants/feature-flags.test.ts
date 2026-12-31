import { describe, expect, it } from 'vitest';
import { CLASSROOM_OPEN, classroomEnabledFor, GUIDED_EMAILS, GUIDED_OPEN, guidedEnabledFor } from './feature-flags';

describe('classroomEnabledFor', () => {
	it.skipIf(CLASSROOM_OPEN)('lets only the beta list in while Classroom is closed', () => {
		expect(classroomEnabledFor('selmetwa@gmail.com')).toBe(true);
		expect(classroomEnabledFor(' SherifLikeTheClash@gmail.com ')).toBe(true);
		expect(classroomEnabledFor('someone@example.com')).toBe(false);
		expect(classroomEnabledFor(null)).toBe(false);
	});

	it.skipIf(CLASSROOM_OPEN)('accepts +tag variants of listed emails only', () => {
		expect(classroomEnabledFor('selmetwa+tutor@gmail.com')).toBe(true);
		expect(classroomEnabledFor('Selmetwa+Student2@gmail.com')).toBe(true);
		expect(classroomEnabledFor('sherifliketheclash+x@gmail.com')).toBe(true);
		expect(classroomEnabledFor('selmetwa+tutor@evil.com')).toBe(false);
		expect(classroomEnabledFor('xselmetwa@gmail.com')).toBe(false);
		expect(classroomEnabledFor('selmetwa2@gmail.com')).toBe(false);
	});
});

describe('guidedEnabledFor', () => {
	it.runIf(GUIDED_OPEN)('lets everyone in once open', () => {
		expect(guidedEnabledFor('someone@example.com')).toBe(true);
		expect(guidedEnabledFor(null)).toBe(true);
	});

	it.skipIf(GUIDED_OPEN)('lets only the listed accounts in before launch', () => {
		expect(GUIDED_EMAILS).toHaveLength(2);
		for (const email of GUIDED_EMAILS) expect(guidedEnabledFor(email)).toBe(true);
		expect(guidedEnabledFor('someone@example.com')).toBe(false);
		expect(guidedEnabledFor(undefined)).toBe(false);
	});
});
