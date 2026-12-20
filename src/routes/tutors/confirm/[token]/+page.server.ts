import type { PageServerLoad } from './$types';
import { confirmApplication } from '$lib/server/tutors/store';
import { tutorContact } from '$lib/server/tutors/contacts';
import { hashToken, isTokenShaped } from '$lib/server/tutors/tokens';
import { notifyReviewer, sendApplicationReceived } from '$lib/server/tutors/emails';

/** The link in the confirmation email: unconfirmed → pending review. */
export const load: PageServerLoad = async ({ params }) => {
	const seo = { title: 'Confirm your tutor profile | Parallel Arabic', description: 'Confirm your email', noindex: true };
	if (!isTokenShaped(params.token)) return { confirmed: false, seo };

	const row = await confirmApplication(hashToken(params.token));
	if (!row) return { confirmed: false, seo };

	const { email } = await tutorContact(row.slug);
	await Promise.all([
		email ? sendApplicationReceived(email, row.first_name).catch((e) => console.error('[tutors] received email failed:', e)) : null,
		notifyReviewer(`new application from ${row.name}`).catch((e) => console.error('[tutors] reviewer alert failed:', e))
	]);
	return { confirmed: true, firstName: row.first_name, seo };
};
