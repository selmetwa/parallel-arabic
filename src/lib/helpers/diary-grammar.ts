import type { TutorExtraction } from '$lib/schemas/tutor-notes-schema';

/** A grammar point from the learner's Tutor Notes, shown on the diary as something to try. */
export type DiaryGrammar = {
	/** The pattern, e.g. "بـ + tool". */
	pattern: string;
	/** Its English label, e.g. "ب for tools". */
	title: string;
	explanation: string;
	dialect: string;
	noteId: string;
	noteTitle: string;
};

type Note = { id: string; title: string; dialect: string; selection: number[] | null; extraction: TutorExtraction };

/**
 * Every grammar point across the notes, newest note first, each listed once (a note split into
 * several lessons repeats the same points on every part). Points the learner unticked are left out.
 */
export function grammarFromNotes(notes: Note[]): DiaryGrammar[] {
	const seen = new Set<string>();
	const out: DiaryGrammar[] = [];
	for (const note of notes) {
		const items = note.extraction?.items ?? [];
		const kept = note.selection ? new Set(note.selection) : null;
		items.forEach((item, i) => {
			if (item.kind !== 'concept' || (kept && !kept.has(i))) return;
			const key = `${note.dialect}|${item.english.trim().toLowerCase()}`;
			if (!item.english.trim() || seen.has(key)) return;
			seen.add(key);
			out.push({
				pattern: item.arabic,
				title: item.english.trim(),
				explanation: item.explanation,
				dialect: note.dialect,
				noteId: note.id,
				noteTitle: note.title
			});
		});
	}
	return out;
}
