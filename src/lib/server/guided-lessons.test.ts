import { describe, expect, it } from 'vitest';
import { GUIDED_EMAILS, GUIDED_OPEN } from '$lib/constants/feature-flags';
import { getCurriculumV2 } from '$lib/data/curriculum-v2';
import { guidedOffer, guidedOnlyLesson } from './guided-lessons';

const email = GUIDED_EMAILS[0];
const modules = getCurriculumV2('levantine')!;
const offer = (user: Parameters<typeof guidedOffer>[0], completed: string[] = [], isSubscribed = true) =>
	guidedOffer(user, 'levantine', modules, new Set(completed), isSubscribed)?.href;
const open = (id: string) => `/lessons/structured/levantine?lessonId=${encodeURIComponent(`speak:${id}`)}`;

describe('guidedOffer', () => {
	it('offers the next voice-led lesson at their level', () => {
		expect(offer({ email, proficiency_level: 'A1' })).toBe(open('base-a1-u02'));
		expect(offer({ email, proficiency_level: 'B1' })).toBe(open('base-b1-u01'));
		expect(offer({ email, proficiency_level: 'A1' }, ['base-a1-u02', 'speak:base-a1-u02'])).toBe(open('base-a1-u03'));
	});

	it('offers B2 to C1 and C2 learners, the highest level recorded', () => {
		expect(offer({ email, proficiency_level: 'C1' })).toBe(open('base-b2-u01'));
	});

	it('offers a free account only the lesson it can open', () => {
		expect(offer({ email, proficiency_level: 'B1' }, [], false)).toBe(open('base-a1-u02'));
		expect(offer({ email }, ['speak:base-a1-u02'], false)).toBeUndefined();
	});

	it('stops once they have chosen a track', () => {
		expect(offer({ email, preferred_track: 'lessons' })).toBeUndefined();
		expect(offer({ email, preferred_track: 'speaking' })).toBeUndefined();
	});

	it('has nothing for dialects without voice-led lessons', () => {
		expect(guidedOffer({ email }, 'saudi', getCurriculumV2('saudi')!, new Set(), true)).toBeNull();
	});

	it.skipIf(GUIDED_OPEN)('shows nobody else anything before launch', () => {
		expect(offer({ email: 'someone@example.com', proficiency_level: 'A1' })).toBeUndefined();
	});
});

describe('guidedOnlyLesson, Darija', () => {
	it('opens all 79 lessons, titled from the course outline', async () => {
		const ids = getCurriculumV2('darija')!.flatMap((m) => m.topics.map((t) => t.id));
		const lessons = (await Promise.all(ids.map((id) => guidedOnlyLesson(id, 'darija')))).filter((l) => l !== null);
		expect(lessons).toHaveLength(79);
		expect(lessons[0]).toMatchObject({ topicId: 'base-a1-u02', title: 'Greetings and Introductions', level: 'A1', track: 'speaking' });
		for (const l of lessons) expect(l.steps[0].type).toBe('guided');
	});
});
