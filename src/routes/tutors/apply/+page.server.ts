import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { consumeRateLimit } from '$lib/server/redis';
import { parseTutorApplication } from '$lib/server/tutors/profile-form';
import { readPhoto, uploadPhoto } from '$lib/server/tutors/photo';
import { deleteApplication, getBySlug, insertApplication, setEditToken, setPhotoPath } from '$lib/server/tutors/store';
import { deleteTutorContact, saveTutorContact, slugsForEmail } from '$lib/server/tutors/contacts';
import { hashToken, newToken } from '$lib/server/tutors/tokens';
import { sendConfirmApplication, sendEditLink } from '$lib/server/tutors/emails';

const CHECK_EMAIL = 'Thanks! Check your email and click the link to confirm. We review your profile once you have.';

export const load: PageServerLoad = () => ({
	seo: {
		title: 'Get listed as an Arabic tutor | Parallel Arabic',
		description: 'Apply to the Parallel Arabic tutor directory. Students find you by dialect and message you directly.',
		noindex: true
	}
});

export const actions: Actions = {
	submit: async ({ request, getClientAddress }) => {
		const form = await request.formData();
		const parsed = parseTutorApplication(form);
		// Bots that fill the hidden field get the same answer as everyone else.
		if (parsed.ok === 'spam') return { message: CHECK_EMAIL };
		if (!parsed.ok) return fail(400, { error: parsed.error });
		const input = parsed.value;

		const photo = readPhoto(form);
		if ('error' in photo) return fail(400, { error: photo.error });

		const [byIp, byEmail] = await Promise.all([
			consumeRateLimit(`tutor-apply:ip:${getClientAddress()}`, 3, 60 * 60),
			consumeRateLimit(`tutor-apply:email:${input.email}`, 2, 24 * 60 * 60)
		]);
		if (!byIp.allowed || !byEmail.allowed) {
			return fail(429, { error: "You've sent a few applications already. Try again later." });
		}

		// One profile per email: someone already listed (or in review) gets an edit link instead,
		// with the same answer on screen so the form can't be used to look up who is listed.
		for (const slug of await slugsForEmail(input.email)) {
			const existing = await getBySlug(slug);
			if (!existing) continue;
			if (existing.status === 'unconfirmed' || existing.status === 'rejected') {
				await deleteApplication(existing.id);
				if (existing.status === 'unconfirmed') await deleteTutorContact(slug);
				continue;
			}
			const token = newToken();
			await setEditToken(existing.id, hashToken(token));
			await sendEditLink(input.email, existing.first_name, token).catch((e) => console.error('[tutors] edit link email failed:', e));
			return { message: CHECK_EMAIL };
		}

		const token = newToken();
		let row;
		try {
			row = await insertApplication(input, {
				confirmTokenHash: hashToken(token),
				confirmExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000)
			});
			await saveTutorContact(row.slug, { email: input.email, whatsapp: input.whatsapp });
			if (photo.file) await setPhotoPath(row.id, await uploadPhoto(row.id, photo.file));
			await sendConfirmApplication(input.email, input.firstName, token);
		} catch (e) {
			console.error('[tutors] application failed:', e);
			if (row) {
				await deleteApplication(row.id);
				await deleteTutorContact(row.slug);
			}
			return fail(500, { error: "Your profile didn't send. Try again in a moment." });
		}
		return { message: CHECK_EMAIL };
	}
};
