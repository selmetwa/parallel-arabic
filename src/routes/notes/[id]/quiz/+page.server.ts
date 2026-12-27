import type { PageServerLoad } from './$types';
import { soloNoteForPage } from '$lib/server/tutor-notes/page';
import { noteWords, toGameWords } from '$lib/helpers/tutor-notes-practice';

export const load: PageServerLoad = async ({ params, parent }) => {
	const { row } = await soloNoteForPage(parent, params.id);
	return {
		note: { id: row.id, title: row.title, dialect: row.dialect },
		words: toGameWords(noteWords(row.extraction.items, row.selection), row.dialect)
	};
};
