import { describe, expect, it } from 'vitest';
import { CLASSROOM_OPEN, classroomEnabledFor } from './feature-flags';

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
