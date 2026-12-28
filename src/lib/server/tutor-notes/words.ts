/**
 * The words of one solo note, or of all of them, for the games, the quiz and
 * the all-words page.
 */
import type { GameWord } from '$lib/games/word-pool';
import { supabase } from '$lib/supabaseClient';
import { wordStats, type WordStat } from '$lib/classroom/metrics';
import { mainDialect, mergeNoteWords, noteWords, toGameWords } from '$lib/helpers/tutor-notes-practice';

export { mainDialect };
import { getTutorLesson, listTutorNoteWords, type TutorNoteWords } from './store';

export const ALL_NOTES = 'all';

export interface NoteWordSet {
	/** The note's id, or ALL_NOTES. */
	id: string;
	title: string;
	dialect: string;
	words: GameWord[];
}

/** `notes` is a note id or ALL_NOTES; `dialect` picks which notes "all" covers. */
export async function noteWordSet(userId: string, notes: string, dialect?: string | null): Promise<NoteWordSet | null> {
	if (notes === ALL_NOTES) {
		const rows = await listTutorNoteWords(userId);
		const d = dialect && rows.some((r) => r.dialect === dialect) ? dialect : mainDialect(rows);
		if (!d) return null;
		return { id: ALL_NOTES, title: 'All your class words', dialect: d, words: toGameWords(mergeNoteWords(rows, d), d) };
	}
	const row = await getTutorLesson(notes, userId);
	if (!row || row.classroom_student_id) return null;
	return {
		id: row.id,
		title: row.title,
		dialect: row.dialect,
		words: toGameWords(noteWords(row.extraction.items, row.selection), row.dialect)
	};
}

export interface TaggedWord extends WordStat {
	noteTitle: string;
	dialect: string;
}

/** Every kept word across their notes with right/wrong counts from practice, missed-often first. */
export async function allNoteWords(userId: string): Promise<{ words: TaggedWord[]; notes: TutorNoteWords[] }> {
	const notes = await listTutorNoteWords(userId);
	const byId = new Map(notes.map((n) => [n.id, n]));
	const results = notes.flatMap((n) => n.extraction.practice?.results ?? []);
	const stats = wordStats(
		notes.map((n) => ({ ...n, session_date: null })),
		results
	);
	return {
		notes,
		words: stats.map((s) => ({
			...s,
			noteTitle: byId.get(s.sessionId)?.title ?? '',
			dialect: byId.get(s.sessionId)?.dialect ?? ''
		}))
	};
}

export interface ReviewStatus {
	/** How many of the words are in their review deck. */
	inDeck: number;
	/** How many of those are due now. */
	due: number;
	/** Words they've forgotten in review at least once, most forgotten first. */
	lapsed: string[];
}

/** Where a note's words stand in the review deck. */
export async function reviewStatus(userId: string, arabic: string[]): Promise<ReviewStatus> {
	if (!arabic.length) return { inDeck: 0, due: 0, lapsed: [] };
	const { data, error } = await supabase
		.from('saved_word')
		.select('arabic_word, next_review_date, lapses')
		.eq('user_id', userId)
		.in('arabic_word', arabic.slice(0, 500));
	if (error) console.error('[tutor-notes] review status failed:', error);
	const rows = (data ?? []) as { arabic_word: string; next_review_date: number | null; lapses: number | null }[];
	const now = Date.now();
	return {
		inDeck: rows.length,
		due: rows.filter((r) => r.next_review_date === null || r.next_review_date <= now).length,
		lapsed: rows
			.filter((r) => (r.lapses ?? 0) > 0)
			.sort((a, b) => (b.lapses ?? 0) - (a.lapses ?? 0))
			.map((r) => r.arabic_word)
	};
}
