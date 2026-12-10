import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Tutors log in with the shared login page and come back to Classroom. */
export const load: PageServerLoad = async ({ locals }) => {
	if ((locals as { user?: unknown }).user) redirect(303, '/classroom');
	redirect(303, `/login?next=${encodeURIComponent('/classroom')}`);
};
