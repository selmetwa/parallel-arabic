import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isValidEmail } from '$lib/server/email';
import { getWaitlistEntry } from '$lib/server/classroom/waitlist';
import { classroomEnabledFor } from '$lib/constants/feature-flags';

/**
 * Tutor sign-up during the beta. Accounts are created by the shared /signup
 * page; an email approved on the waitlist becomes a tutor account when it is
 * created (syncSupabaseUserWithDB). This page only checks the approval first.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	if ((locals as { user?: unknown }).user) redirect(303, '/classroom');
	return { email: url.searchParams.get('email') ?? '' };
};

export const actions: Actions = {
	check: async ({ request }) => {
		const email = String((await request.formData()).get('email') ?? '').trim().toLowerCase();
		if (!isValidEmail(email)) return fail(400, { email, error: 'Enter a valid email address.' });

		const entry = await getWaitlistEntry(email);
		if (entry?.approved_at && classroomEnabledFor(email)) redirect(303, `/signup?next=${encodeURIComponent('/classroom')}`);
		return { email, status: entry ? ('waiting' as const) : ('unknown' as const) };
	}
};
