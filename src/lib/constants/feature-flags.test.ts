import { describe, expect, it } from 'vitest';
import { CLASSROOM_OPEN, classroomEnabledFor } from './feature-flags';

describe('classroomEnabledFor', () => {
	it.skipIf(CLASSROOM_OPEN)('lets only the beta list in while Classroom is closed', () => {
		expect(classroomEnabledFor('selmetwa@gmail.com')).toBe(true);
		expect(classroomEnabledFor(' SherifLikeTheClash@gmail.com ')).toBe(true);
		expect(classroomEnabledFor('someone@example.com')).toBe(false);
		expect(classroomEnabledFor(null)).toBe(false);
	});
});
