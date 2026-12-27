import type { PageServerLoad } from './$types';
import { soloNoteForPage } from '$lib/server/tutor-notes/page';
import { noteWords } from '$lib/helpers/tutor-notes-practice';

export const load: PageServerLoad = async ({ params, parent }) => {
	const { row } = await soloNoteForPage(parent, params.id);
	return {
		note: { id: row.id, title: row.title },
		wordCount: noteWords(row.extraction.items, row.selection).length,
		// Stories from before they were saved as generated stories have no id; write a new one.
		story: row.extraction.practice?.story?.id ? row.extraction.practice.story : null
	};
};
