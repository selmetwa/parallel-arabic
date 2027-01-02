import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';
import { isDialect } from '$lib/constants/dialects';
import { DIARY_MAX_CHARS, parsePrompt } from '$lib/constants/diary';
import { localDayKey } from '$lib/helpers/streak';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription';
import { awardXp } from '$lib/helpers/award-xp';
import { touchStreak } from '$lib/helpers/track-activity';
import { logActivity } from '$lib/server/activity';
import { correctDiaryEntry, getDiaryEntry, saveDiaryEntry } from '$lib/server/diary';
import { supabase } from '$lib/supabaseClient';

/**
 * Checks today's Daily Diary entry: corrects it into the chosen dialect and saves it.
 * Subscribers only. One entry per local day; re-checks aren't capped (check_count is kept to
 * spot heavy use).
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	// No App.Locals declaration in this project; narrowed here as in /api/speech-to-text.
	const { user } = locals as { user?: { id: string; timezone?: string | null } | null };
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });
	if (!(await getUserHasActiveSubscription(user.id))) {
		return json({ error: 'Daily Diary is part of a subscription.', requiresSubscription: true }, { status: 403 });
	}

	const input = await request.json().catch(() => null);
	const body = typeof input?.body === 'string' ? input.body.trim() : '';
	const dialect = input?.dialect;
	if (!body) return json({ error: 'Write something first.' }, { status: 400 });
	if (body.length > DIARY_MAX_CHARS) {
		return json({ error: `Keep it under ${DIARY_MAX_CHARS} characters.` }, { status: 400 });
	}
	if (!isDialect(dialect)) return json({ error: 'Invalid dialect' }, { status: 400 });
	// A prompt from the list, or null for free writing.
	const picked = parsePrompt(input?.prompt ?? null);
	if (!picked.ok) return json({ error: 'Invalid prompt' }, { status: 400 });
	const { prompt } = picked;

	const apiKey = env['GEMINI_API_KEY'];
	if (!apiKey) return json({ error: 'Checking is unavailable right now.' }, { status: 500 });

	const dayKey = localDayKey(Date.now(), user.timezone);
	let existing;
	try {
		existing = await getDiaryEntry(user.id, dayKey);
	} catch (e) {
		console.error('Error loading diary entry:', e);
		return json({ error: 'Could not load today’s entry.' }, { status: 500 });
	}

	let corrections;
	try {
		corrections = await correctDiaryEntry(apiKey, body, dialect, prompt);
	} catch (e) {
		console.error('Error correcting diary entry:', e);
		return json({ error: 'Checking failed. Please try again.' }, { status: 500 });
	}

	const entry = { dayKey, dialect, prompt, body, corrections, checkCount: (existing?.checkCount ?? 0) + 1 };
	try {
		await saveDiaryEntry(user.id, entry, !existing);
	} catch (e) {
		console.error('Error saving diary entry:', e);
		return json({ error: 'Could not save your entry. Please try again.' }, { status: 500 });
	}

	// The day's first check is what counts: XP, the streak and the "write" daily goal.
	if (!existing) {
		await Promise.all([awardXp(user.id, 'diary_entry', supabase), touchStreak(user.id), logActivity(user.id, 'write')]);
	}

	return json({ entry });
};
