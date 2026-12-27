import type { PageServerLoad } from './$types';
import { soloNoteForPage } from '$lib/server/tutor-notes/page';
import { reviewStatus } from '$lib/server/tutor-notes/words';
import { missedOften, wordKey, wordStats } from '$lib/classroom/metrics';
import { noteWords } from '$lib/helpers/tutor-notes-practice';

/** The note as one page to read or print before the next class, with the words they keep missing first. */
export const load: PageServerLoad = async ({ params, parent }) => {
	const { row, userId } = await soloNoteForPage(parent, params.id);
	const words = noteWords(row.extraction.items, row.selection);

	// Missed in this note's quizzes and stories, or forgotten in review.
	const stats = wordStats([{ ...row, session_date: null }], row.extraction.practice?.results ?? []);
	const missed = new Map(stats.filter((s) => s.wrong > 0).map((s) => [wordKey(s.item.arabic), s]));
	const lapsed = new Set((await reviewStatus(userId, words.map((w) => w.arabic))).lapsed.map(wordKey));
	const toGoOver = words
		.filter((w) => missed.has(wordKey(w.arabic)) || lapsed.has(wordKey(w.arabic)))
		.map((w) => {
			const s = missed.get(wordKey(w.arabic));
			return {
				arabic: w.arabicTashkeel || w.arabic,
				transliteration: w.transliteration,
				english: w.english,
				why: s && missedOften(s) ? `missed ${s.wrong} times` : s ? `missed ${s.wrong} of ${s.wrong + s.right}` : 'forgotten in review'
			};
		});

	return {
		note: {
			id: row.id,
			title: row.title,
			dialect: row.dialect,
			date: row.created_at,
			items: row.extraction.items,
			selection: row.selection
		},
		toGoOver
	};
};
