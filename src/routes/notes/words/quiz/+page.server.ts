import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { ALL_NOTES, noteWordSet } from '$lib/server/tutor-notes/words';

/** A quiz over every note's words in one dialect (`?dialect=`, else the one most notes are in). */
export const load: PageServerLoad = async ({ parent, url }) => {
	const { session, user, isSubscribed } = await parent();
	if (!session || !user) redirect(302, '/login');
	if (!isSubscribed) redirect(302, '/notes');
	const set = await noteWordSet(user.id, ALL_NOTES, url.searchParams.get('dialect'));
	return { dialect: set?.dialect ?? 'egyptian-arabic', words: set?.words ?? [] };
};
