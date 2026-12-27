import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { allNoteWords, mainDialect } from '$lib/server/tutor-notes/words';
import { missedOften } from '$lib/classroom/metrics';

/** Every word from every solo note, once each, tagged with the note it came from. */
export const load: PageServerLoad = async ({ parent }) => {
	const { session, user, isSubscribed } = await parent();
	if (!session || !user) redirect(302, '/login');
	if (!isSubscribed) redirect(302, '/notes');

	const { words, notes } = await allNoteWords(user.id);
	return {
		notes: notes.map((n) => ({ id: n.id, title: n.title, dialect: n.dialect })),
		mainDialect: mainDialect(notes),
		words: words.map((w) => ({
			arabic: w.item.arabicTashkeel || w.item.arabic,
			transliteration: w.item.transliteration,
			english: w.item.english,
			noteId: w.sessionId,
			noteTitle: w.noteTitle,
			dialect: w.dialect,
			right: w.right,
			wrong: w.wrong,
			missedOften: missedOften(w)
		}))
	};
};
