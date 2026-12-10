import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { addToWaitlist, parseWaitlistForm, sendWaitlistConfirmation } from '$lib/server/classroom/waitlist';

export const actions: Actions = {
	join: async ({ request }) => {
		const parsed = parseWaitlistForm(await request.formData());
		// Bots that fill the hidden field get the same answer as everyone else.
		if (parsed.ok === 'spam') return { joined: true };
		if (!parsed.ok) return fail(400, { error: parsed.error });

		try {
			const isNew = await addToWaitlist(parsed.entry);
			if (isNew) {
				sendWaitlistConfirmation(parsed.entry.email).catch((e) =>
					console.error('[waitlist] confirmation email failed:', e)
				);
			}
		} catch (e) {
			console.error('[waitlist] insert failed:', e);
			return fail(500, { error: 'Something went wrong. Try again in a moment.' });
		}
		// Same answer whether or not the email was already on the list.
		return { joined: true };
	}
};
