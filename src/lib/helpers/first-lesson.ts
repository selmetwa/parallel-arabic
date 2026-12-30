import { findV2Topic, getCurriculumV2 } from '$lib/data/curriculum-v2';
import { guidedEnabledFor } from '$lib/constants/feature-flags';
import { guidedFirst, SPEAK_PREFIX } from '$lib/constants/lesson-tracks';

export interface FirstLesson {
	href: string;
	title: string;
}

/**
 * The single lesson a new learner should open next — a deep link, not a hub
 * page to choose from (docs/onboarding-v3-plan.md). Shared by the onboarding
 * plan screen, the first-run home card and the day-1/day-3 nudge emails.
 *
 * - Dialects with a v2 curriculum open a lesson directly via `?lessonId=`.
 *   Free accounts can only open the very first lesson, so subscribers get the
 *   first lesson at their level and everyone else gets lesson one.
 * - Dialects with voice-led speaking lessons open the first of those instead
 *   (docs/plans/2026-12-30-guided-onboarding.md); the speaking track has its own free lesson.
 * - Anything else falls back to that dialect's lesson path.
 *
 * Beginners (A1) get lesson one too, not the alphabet: lessons show
 * transliteration, and the alphabet page records no progress, so it left new
 * users stuck on the first-run card with nothing to come back to.
 */
export type WelcomeKind = 'trial' | 'subscribed';

/**
 * Where someone goes right after starting a trial or subscribing: their first lesson,
 * flagged so the lesson page shows a one-time welcome banner (`?welcome=`).
 */
export function welcomeLessonHref(
	dialect: string | null | undefined,
	level: string | null | undefined,
	kind: WelcomeKind,
	email?: string | null
): string {
	const { href } = firstLesson(dialect, level, true, email);
	return `${href}${href.includes('?') ? '&' : '?'}welcome=${kind}`;
}

export function firstLesson(
	dialect: string | null | undefined,
	level: string | null | undefined,
	isSubscribed = false,
	/** Whose lesson it is: voice-led lessons are limited to listed accounts until launch. */
	email?: string | null
): FirstLesson {
	const d = dialect || 'egyptian-arabic';
	const modules = getCurriculumV2(d);
	if (!modules?.length) {
		return { href: `/lessons/structured/${d}`, title: 'Your first lesson' };
	}

	const guided = guidedFirst(d, isSubscribed ? level : 'A1');
	if (guided && guidedEnabledFor(email)) {
		return {
			href: `/lessons/structured/${d}?lessonId=${encodeURIComponent(SPEAK_PREFIX + guided)}`,
			title: findV2Topic(d, guided)?.topic.title ?? 'Your first lesson'
		};
	}

	const module = (isSubscribed && modules.find((m) => m.level === level)) || modules[0];
	const topic = module.topics[0];
	return {
		href: `/lessons/structured/${d}?lessonId=${encodeURIComponent(topic.id)}`,
		title: topic.title
	};
}
