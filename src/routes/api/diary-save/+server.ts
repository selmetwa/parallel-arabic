import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { DIARY_MAX_CHARS } from '$lib/constants/diary';
import { localDayKey } from '$lib/helpers/streak';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription';
import { getDiaryEntry, saveDiaryEntry } from '$lib/server/diary';

/**
 * Saves today's checked Daily Diary entry as it is now (with any edits made after checking),
 * keeping its corrections. Checking is what creates the entry, so there must be one already.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { user } = locals as { user?: { id: string; timezone?: string | null } | null };
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!(await getUserHasActiveSubscription(user.id))) {
		return json({ error: 'Daily Diary is part of a subscription.', requiresSubscription: true }, { status: 403 });
	}

	const input = await request.json().catch(() => null);
	const body = typeof input?.body === 'string' ? input.body.trim() : '';
	if (!body) return json({ error: 'Write something first.' }, { status: 400 });
	if (body.length > DIARY_MAX_CHARS) {
		return json({ error: `Keep it under ${DIARY_MAX_CHARS} characters.` }, { status: 400 });
	}

	const dayKey = localDayKey(Date.now(), user.timezone);
	try {
		const existing = await getDiaryEntry(user.id, dayKey);
		if (!existing) return json({ error: 'Check your entry before saving it.' }, { status: 400 });
		const entry = { ...existing, body };
		await saveDiaryEntry(user.id, entry, false);
		return json({ entry });
	} catch (e) {
		console.error('Error saving diary entry:', e);
		return json({ error: 'Could not save your entry. Please try again.' }, { status: 500 });
	}
};
