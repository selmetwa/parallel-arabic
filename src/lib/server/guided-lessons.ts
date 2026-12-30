import type { GeneratedLessonV2 } from '$lib/schemas/lesson-v2-schema';
import type { GuidedScript } from '$lib/guided/types';

/** Built by `npm run build:guided`; loaded only when its lesson is opened. */
const scripts = import.meta.glob<GuidedScript>('../data/guided/*/*.json', { import: 'default' });

/** The speaking lesson led by the voice tutor, when the unit has a script; otherwise the lesson as it is. */
export async function withGuidedSteps(lesson: GeneratedLessonV2, topicId: string, dialect: string): Promise<GeneratedLessonV2> {
	const load = scripts[`../data/guided/${dialect}/${topicId}.json`];
	return load ? { ...lesson, steps: (await load()).steps } : lesson;
}
