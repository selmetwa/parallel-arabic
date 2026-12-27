/**
 * Where a learner is in their dialect's v2 course: the next lesson to open, how
 * far through they are, and the level they're on. Pure, so it can be tested;
 * src/lib/server/today-path.ts gathers the inputs.
 */
import type { CurriculumV2Module } from '$lib/data/curriculum-v2';

export type CourseLessonState = 'done' | 'next' | 'todo' | 'locked';

export interface CourseLesson {
	id: string;
	title: string;
	state: CourseLessonState;
}

export interface CourseProgress {
	totalLessons: number;
	completedLessons: number;
	pct: number;
	/** The level holding the next lesson (or the last one they finished). */
	level: {
		code: string;
		title: string;
		done: number;
		total: number;
		lessons: CourseLesson[];
	} | null;
	/** The lesson to open next, or null when there's none they can open. */
	next: { id: string; title: string; href: string } | null;
	/** Every lesson they can open from their level on is done. */
	finished: boolean;
	/** A free account has finished its one free lesson. */
	locked: boolean;
}

export interface CourseInput {
	dialect: string;
	modules: CurriculumV2Module[];
	/** Completed progress ids, prefixed on the speaking track. */
	completed: Set<string>;
	isSubscribed: boolean;
	proficiencyLevel?: string | null;
	/** Progress-id prefix for the speaking track (SPEAK_PREFIX), else ''. */
	prefix: string;
	/** On the speaking track: the topic ids that have a speaking unit. */
	available?: Set<string> | null;
}

export function lessonHref(dialect: string, progressId: string): string {
	return `/lessons/structured/${dialect}?lessonId=${encodeURIComponent(progressId)}`;
}

export function courseProgress(input: CourseInput): CourseProgress {
	const { dialect, modules, completed, isSubscribed, prefix, available } = input;
	const isDone = (id: string) => completed.has(prefix + id);

	const all = modules.flatMap((m) => m.topics.map((t) => ({ ...t, module: m })));
	const topics = available ? all.filter((t) => available.has(t.id)) : all;
	const firstId = topics[0]?.id;

	// Subscribers start from their level; free accounts only get the first lesson.
	const levelIndex = Math.max(0, modules.findIndex((m) => m.level === input.proficiencyLevel));
	const fromLevel = new Set(modules.slice(levelIndex).flatMap((m) => m.topics.map((t) => t.id)));
	const candidates = isSubscribed ? topics.filter((t) => fromLevel.has(t.id)) : topics.slice(0, 1);
	const nextTopic = candidates.find((t) => !isDone(t.id)) ?? null;

	const completedLessons = topics.filter((t) => isDone(t.id)).length;
	const totalLessons = topics.length;

	// The level to show: the next lesson's, else the last finished one's, else the first.
	const lastDone = [...topics].reverse().find((t) => isDone(t.id));
	const levelModule = nextTopic?.module ?? lastDone?.module ?? topics[0]?.module ?? null;

	const stateOf = (id: string): CourseLessonState => {
		if (isDone(id)) return 'done';
		if (id === nextTopic?.id) return 'next';
		if (!isSubscribed && id !== firstId) return 'locked';
		return 'todo';
	};

	const levelLessons = levelModule
		? topics.filter((t) => t.module.id === levelModule.id).map((t) => ({ id: t.id, title: t.title, state: stateOf(t.id) }))
		: [];

	return {
		totalLessons,
		completedLessons,
		pct: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
		level: levelModule
			? {
					code: levelModule.level,
					title: levelModule.title,
					done: levelLessons.filter((l) => l.state === 'done').length,
					total: levelLessons.length,
					lessons: levelLessons
				}
			: null,
		next: nextTopic ? { id: nextTopic.id, title: nextTopic.title, href: lessonHref(dialect, prefix + nextTopic.id) } : null,
		finished: isSubscribed && !nextTopic && candidates.length > 0,
		locked: !isSubscribed && !nextTopic && totalLessons > 1
	};
}

/**
 * Whether a lesson they left part-way through can be reopened. Subscribers open
 * any; a free account only the lesson the course offers it next (its free one),
 * so one started before a subscription ended isn't offered: the lessons page
 * would refuse to open it. `topicId` may carry the speaking-track prefix.
 */
export function canOpenLesson(
	topicId: string,
	isSubscribed: boolean,
	course: Pick<CourseProgress, 'next'> | null
): boolean {
	if (isSubscribed || !course) return true;
	const bare = (id: string) => id.replace(/^speak:/, '');
	return !!course.next && bare(course.next.id) === bare(topicId);
}
