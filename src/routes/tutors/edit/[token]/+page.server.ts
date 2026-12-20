import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { consumeRateLimit } from '$lib/server/redis';
import { parseTutorEdit } from '$lib/server/tutors/profile-form';
import { readPhoto, uploadPhoto } from '$lib/server/tutors/photo';
import { getByEditToken, photoUrl, saveEdit, setHidden, type PendingChanges, type TutorProfileRow } from '$lib/server/tutors/store';
import { saveTutorContact, tutorContact } from '$lib/server/tutors/contacts';
import { hashToken, isTokenShaped } from '$lib/server/tutors/tokens';
import { notifyReviewer } from '$lib/server/tutors/emails';
import type { ProfileFormValues } from '$lib/constants/tutors';

const seo = { title: 'Edit your tutor profile | Parallel Arabic', description: 'Edit your tutor profile', noindex: true };

async function rowFor(token: string): Promise<TutorProfileRow | null> {
	if (!isTokenShaped(token)) return null;
	const row = await getByEditToken(hashToken(token));
	return row && row.status !== 'rejected' && row.status !== 'unconfirmed' ? row : null;
}

/** The form starts from the edit waiting for review, if there is one, else the live profile. */
function formValues(row: TutorProfileRow, whatsapp: string | undefined): ProfileFormValues {
	const p = row.pending_changes;
	const price = p ? p.price : row.price_amount !== null && row.price_currency ? { amount: Number(row.price_amount), currency: row.price_currency } : null;
	const photoPath = p && p.photoPath !== undefined ? p.photoPath : row.photo_path;
	return {
		name: p?.name ?? row.name,
		country: p?.country ?? row.country,
		dialects: p?.dialects ?? row.dialects,
		headline: p?.headline ?? row.headline,
		about: (p?.about ?? row.about).join('\n\n'),
		credentials: (p?.credentials ?? row.credentials).join('\n'),
		priceAmount: price ? String(price.amount) : '',
		priceCurrency: price?.currency ?? 'USD',
		whatsapp: (p && p.whatsapp !== undefined ? p.whatsapp : whatsapp) ?? '',
		photoUrl: photoUrl(photoPath)
	};
}

export const load: PageServerLoad = async ({ params }) => {
	const row = await rowFor(params.token);
	if (!row) return { valid: false as const, seo };
	const contact = await tutorContact(row.slug);
	return {
		valid: true as const,
		seo,
		slug: row.slug,
		status: row.status,
		email: contact.email ?? '',
		hasPendingEdit: !!row.pending_changes,
		initial: formValues(row, contact.whatsapp)
	};
};

export const actions: Actions = {
	save: async ({ params, request, getClientAddress }) => {
		const row = await rowFor(params.token);
		if (!row) return fail(404, { error: 'This edit link no longer works. Ask for a new one.' });
		const { allowed } = await consumeRateLimit(`tutor-edit:ip:${getClientAddress()}`, 10, 60 * 60);
		if (!allowed) return fail(429, { error: "You've saved a few times already. Try again later." });

		const form = await request.formData();
		const parsed = parseTutorEdit(form);
		if (parsed.ok === 'spam') return { message: 'Saved.' };
		if (!parsed.ok) return fail(400, { error: parsed.error });
		const photo = readPhoto(form);
		if ('error' in photo) return fail(400, { error: photo.error });

		const { whatsapp, ...profile } = parsed.value;
		const changes: PendingChanges = { ...profile, whatsapp };
		try {
			if (photo.file) changes.photoPath = await uploadPhoto(row.id, photo.file);
			else if (form.get('removePhoto') === 'on') changes.photoPath = null;
			const result = await saveEdit(row, changes);
			if (result === 'updated') {
				// Not live yet, so nothing to protect: the WhatsApp number changes at once too.
				await saveTutorContact(row.slug, { whatsapp });
				return { message: 'Saved. Your profile is still waiting for review.' };
			}
			await notifyReviewer(`${row.name} edited their profile`).catch((e) => console.error('[tutors] reviewer alert failed:', e));
			return { message: "Saved. We'll review your changes, and your current profile stays up until then." };
		} catch (e) {
			console.error('[tutors] edit failed:', e);
			return fail(500, { error: "Your changes didn't save. Try again in a moment." });
		}
	},

	visibility: async ({ params, request }) => {
		const row = await rowFor(params.token);
		if (!row) return fail(404, { error: 'This edit link no longer works. Ask for a new one.' });
		const hide = (await request.formData()).get('hide') === 'on';
		const changed = await setHidden(row, hide);
		if (!changed) return fail(409, { error: "That didn't change anything. Reload the page and try again." });
		return { message: hide ? 'Your profile is hidden from the directory.' : 'Your profile is back in the directory.' };
	}
};
