import { isSpeakingOnly, SPEAK_PREFIX, type TrackUser } from '$lib/constants/lesson-tracks';
import { GUIDED_OPEN, guidedEnabledFor } from '$lib/constants/feature-flags';
import { findV2Topic, type CurriculumV2Module } from '$lib/data/curriculum-v2';
import { courseProgress } from '$lib/helpers/course-progress';
import { checkExistingLessonsV2, loadLessonV2 } from '$lib/helpers/lesson-file-helper';
import type { GeneratedLessonV2 } from '$lib/schemas/lesson-v2-schema';
import type { GuidedScript } from '$lib/guided/types';

/** Built by `npm run build:guided`; loaded only when its lesson is opened. */
const scripts = import.meta.glob<GuidedScript>('../data/guided/*/*.json', { import: 'default' });

const hasScript = (topicId: string, dialect: string) => `../data/guided/${dialect}/${topicId}.json` in scripts;

/**
 * Which units have a speaking lesson. Fusha has no written speaking lessons, only
 * voice-led ones, so a unit with a script counts too.
 */
export async function existingSpeakingLessons(topicIds: string[], dialect: string): Promise<Record<string, { exists: boolean }>> {
	const written = await checkExistingLessonsV2(topicIds, dialect, 'speaking');
	return Object.fromEntries(
		topicIds.map((id) => [id, { exists: !!written[id]?.exists || (GUIDED_OPEN && hasScript(id, dialect)) }])
	);
}

/**
 * A voice-led lesson with no written speaking lesson behind it: the regular lesson supplies its
 * title and level, or the course outline where there is no regular lesson either (Darija).
 */
export async function guidedOnlyLesson(topicId: string, dialect: string): Promise<GeneratedLessonV2 | null> {
	if (!hasScript(topicId, dialect)) return null;
	const lesson = isSpeakingOnly(dialect) ? outlineLesson(topicId, dialect) : await loadLessonV2(topicId, dialect);
	return lesson && withGuidedSteps({ ...lesson, track: 'speaking' }, topicId, dialect);
}

function outlineLesson(topicId: string, dialect: string): GeneratedLessonV2 | null {
	const found = findV2Topic(dialect, topicId);
	return found && { schemaVersion: 2, topicId, title: found.topic.title, dialect, level: found.module.level, objectives: [], vocab: [], steps: [] };
}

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
	const available = new Set(ids.filter((id) => hasScript(id, dialect)));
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
