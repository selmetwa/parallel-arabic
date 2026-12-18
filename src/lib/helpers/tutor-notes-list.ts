/**
 * The /notes list: a note split into several lessons shows as one group with
 * its parts in order, and each lesson says whether it's started or finished.
 */

export interface NoteLesson {
	id: string;
	title: string;
	status: string;
	step_count: number | null;
	last_step: number;
	completed_at: number | null;
	created_at: number;
	parts: string[] | null;
}

export type NoteProgress =
	| { kind: 'in_progress'; step: number; total: number }
	| { kind: 'done' }
	| null;

export type NoteEntry<T extends NoteLesson> =
	| { kind: 'single'; lesson: T }
	| { kind: 'group'; id: string; title: string; lessons: T[] };

/** A started lesson reads as in progress, even one finished before and reopened. */
export function noteProgress(lesson: NoteLesson): NoteProgress {
	if (lesson.status !== 'ready') return null;
	if (lesson.last_step > 0 && lesson.step_count) {
		const total = lesson.step_count;
		return { kind: 'in_progress', step: Math.min(lesson.last_step + 1, total), total };
	}
	return lesson.completed_at ? { kind: 'done' } : null;
}

/** "Verbs (1 of 3)" → "Verbs". */
export function noteGroupTitle(title: string): string {
	return title.replace(/\s*\(\d+ of \d+\)\s*$/, '');
}

/** Groups split notes at the position of their newest part, keeping the list's order otherwise. */
export function groupNoteLessons<T extends NoteLesson>(lessons: T[]): NoteEntry<T>[] {
	const byId = new Map(lessons.map((l) => [l.id, l]));
	const placed = new Set<string>();
	const entries: NoteEntry<T>[] = [];
	for (const lesson of lessons) {
		if (placed.has(lesson.id)) continue;
		const parts = (lesson.parts ?? []).map((id) => byId.get(id)).filter((l): l is T => !!l);
		if (parts.length < 2) {
			placed.add(lesson.id);
			entries.push({ kind: 'single', lesson });
			continue;
		}
		for (const p of parts) placed.add(p.id);
		entries.push({ kind: 'group', id: parts[0].id, title: noteGroupTitle(parts[0].title), lessons: parts });
	}
	return entries;
}
