import { SPEAK_PREFIX, type TrackUser } from '$lib/constants/lesson-tracks';
import { guidedEnabledFor } from '$lib/constants/feature-flags';
import type { CurriculumV2Module } from '$lib/data/curriculum-v2';
import { courseProgress } from '$lib/helpers/course-progress';
import type { GeneratedLessonV2 } from '$lib/schemas/lesson-v2-schema';
import type { GuidedScript } from '$lib/guided/types';

/** Built by `npm run build:guided`; loaded only when its lesson is opened. */
const scripts = import.meta.glob<GuidedScript>('../data/guided/*/*.json', { import: 'default' });

/** The speaking lesson led by the voice tutor, when the unit has a script; otherwise the lesson as it is. */
export async function withGuidedSteps(lesson: GeneratedLessonV2, topicId: string, dialect: string): Promise<GeneratedLessonV2> {
	const load = scripts[`../data/guided/${dialect}/${topicId}.json`];
	return load ? { ...lesson, steps: (await load()).steps } : lesson;
}

/**
 * The voice-led lesson to suggest on Home to someone taking the regular lessons:
 * the next one at their level, or null once they have chosen a track. B2 is the
 * highest level recorded, so C1 and C2 learners are offered that.
 */
export function guidedOffer(
	user: TrackUser & { proficiency_level?: string | null },
	dialect: string,
	modules: CurriculumV2Module[],
	completed: Set<string>,
	isSubscribed: boolean
): { title: string; href: string } | null {
	if (user.preferred_track || !guidedEnabledFor(user.email)) return null;
	const ids = modules.flatMap((m) => m.topics.map((t) => t.id));
	const available = new Set(ids.filter((id) => `../data/guided/${dialect}/${id}.json` in scripts));
	const level = user.proficiency_level;
	const { next } = courseProgress({
		dialect,
		modules,
		completed,
		isSubscribed,
		proficiencyLevel: level === 'C1' || level === 'C2' ? 'B2' : level,
		prefix: SPEAK_PREFIX,
		available
	});
	return next && { title: next.title, href: next.href };
}
