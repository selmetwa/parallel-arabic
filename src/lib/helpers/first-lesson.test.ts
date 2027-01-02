import { describe, expect, it } from 'vitest';
import { firstLesson, welcomeLessonHref } from './first-lesson';
import { onboardingLines, onboardingScenario } from '$lib/constants/tutor-scenarios';
import { getCurriculumV2 } from '$lib/data/curriculum-v2';
import { GUIDED_EMAILS, GUIDED_OPEN } from '$lib/constants/feature-flags';

/** An account with voice-led lessons before launch. */
const LISTED = GUIDED_EMAILS[0];

describe('firstLesson', () => {
	const speak = (dialect: string, id: string) => `/lessons/structured/${dialect}?lessonId=speak%3A${id}`;

	it('starts beginners on the first voice-led lesson, not the alphabet', () => {
		expect(firstLesson('levantine', 'A1', false, LISTED).href).toBe(speak('levantine', 'base-a1-u02'));
		expect(firstLesson('levantine', null, false, LISTED).href).toBe(speak('levantine', 'base-a1-u02'));
		expect(firstLesson('levantine', 'A1', true, LISTED).href).toBe(speak('levantine', 'base-a1-u02'));
	});

	it('gives free accounts the free lesson, whatever their level', () => {
		expect(firstLesson('egyptian-arabic', 'B1', false, LISTED).href).toBe(speak('egyptian-arabic', 'eg-a1-u02'));
	});

	it('gives subscribers the first voice-led lesson at their level', () => {
		expect(firstLesson('egyptian-arabic', 'B1', true, LISTED).href).toBe(speak('egyptian-arabic', 'eg-b1-u01'));
	});

	it('gives C1 and C2 subscribers the B2 voice-led lessons, the highest recorded', () => {
		expect(firstLesson('egyptian-arabic', 'C1', true, LISTED).href).toBe(speak('egyptian-arabic', 'eg-b2-u01'));
		expect(firstLesson('levantine', 'C2', true, LISTED).href).toBe(speak('levantine', 'base-b2-u01'));
	});

	it.skipIf(GUIDED_OPEN)('keeps the regular lessons for everyone else before launch', () => {
		const modules = getCurriculumV2('levantine')!;
		const b1 = modules.find((m) => m.level === 'B1')!;
		const regular = (id: string) => `/lessons/structured/levantine?lessonId=${id}`;
		expect(firstLesson('levantine', 'B1', true, 'someone@example.com').href).toBe(regular(b1.topics[0].id));
		expect(firstLesson('levantine', 'B1').href).toBe(regular(modules[0].topics[0].id));
	});

	it('falls back to the lesson path for dialects without a v2 curriculum', () => {
		expect(firstLesson('tunisian', 'A2').href).toBe('/lessons/structured/tunisian');
	});
});

describe('onboardingScenario', () => {
	it('picks the conversation from the learning reason', () => {
		expect(onboardingScenario('Travel', 'egyptian-arabic')?.id).toBe('ordering-coffee');
		expect(onboardingScenario('Heritage', 'darija')?.id).toBe('talking-about-family');
		expect(onboardingScenario('Work', 'levantine')?.id).toBe('introducing-yourself');
		expect(onboardingScenario(null, 'fusha')?.id).toBe('introducing-yourself');
	});

	it('has a dialog for every dialect onboarding offers', () => {
		for (const reason of ['Travel', 'Heritage', 'Work']) {
			for (const dialect of ['egyptian-arabic', 'levantine', 'fusha', 'darija'] as const) {
				expect(onboardingScenario(reason, dialect)?.dialogs[dialect]).toBeTruthy();
			}
		}
	});
});

describe('onboardingLines', () => {
	it('plays you, them, you, ending on an answer, in every dialect', () => {
		for (const reason of ['Work', 'Travel', 'Heritage']) {
			for (const dialect of ['egyptian-arabic', 'levantine', 'fusha', 'darija'] as const) {
				const lines = onboardingLines(onboardingScenario(reason, dialect), dialect);
				expect(lines.map((l) => l.speaker)).toEqual(['student', 'other', 'student']);
				expect(lines.at(-1)?.english).not.toMatch(/\?$/);
			}
		}
	});
});

describe('welcomeLessonHref', () => {
	it('opens the first lesson at their level, flagged for the welcome banner', () => {
		expect(welcomeLessonHref('egyptian-arabic', 'B1', 'trial', LISTED)).toBe(
			'/lessons/structured/egyptian-arabic?lessonId=speak%3Aeg-b1-u01&welcome=trial'
		);
	});

	it('starts the query string for a dialect without v2 lessons', () => {
		expect(welcomeLessonHref('tunisian', 'A1', 'subscribed')).toBe(
			'/lessons/structured/tunisian?welcome=subscribed'
		);
	});
});
