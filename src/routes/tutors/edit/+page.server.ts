import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isValidEmail } from '$lib/server/email';
import { consumeRateLimit } from '$lib/server/redis';
import { getBySlug, setEditToken } from '$lib/server/tutors/store';
import { slugsForEmail } from '$lib/server/tutors/contacts';
import { hashToken, newToken } from '$lib/server/tutors/tokens';
import { sendEditLink } from '$lib/server/tutors/emails';

// Same answer whether or not the email has a profile, so this can't be used to look tutors up.
const SENT = "If that email has a tutor profile, we've sent it a link to edit it. Check your inbox.";

export const load: PageServerLoad = () => ({
	seo: { title: 'Edit your tutor profile | Parallel Arabic', description: 'Get a link to edit your tutor profile', noindex: true }
});

export const actions: Actions = {
	request: async ({ request, getClientAddress }) => {
		const form = await request.formData();
		if (typeof form.get('website') === 'string' && (form.get('website') as string).trim()) return { message: SENT };
		const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 255);
		if (!isValidEmail(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, { error: 'Enter the email address your profile uses.' });
		}
		const [byIp, byEmail] = await Promise.all([
			consumeRateLimit(`tutor-edit-link:ip:${getClientAddress()}`, 5, 60 * 60),
			consumeRateLimit(`tutor-edit-link:email:${email}`, 3, 24 * 60 * 60)
		]);
		if (!byIp.allowed || !byEmail.allowed) return fail(429, { error: "You've asked for a few links already. Try again later." });

		for (const slug of await slugsForEmail(email)) {
			const row = await getBySlug(slug);
			// Only profiles past email confirmation have anything to edit.
			if (!row || row.status === 'unconfirmed' || row.status === 'rejected') continue;
			const token = newToken();
			await setEditToken(row.id, hashToken(token));
			await sendEditLink(email, row.first_name, token).catch((e) => console.error('[tutors] edit link email failed:', e));
			break;
		}
		return { message: SENT };
	}
};
