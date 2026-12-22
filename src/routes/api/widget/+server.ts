import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabase } from '$lib/supabaseClient';
import { localDayKey } from '$lib/helpers/streak';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';
import { FALLBACK_DIALECT, pickDayWords, wordList } from '$lib/server/word-of-the-day';

/** Days of words sent at once, so the widget keeps changing word while the app stays closed. */
const DAYS = 7;

/**
 * What the iOS home-screen widget shows: the streak as stored (the widget works
 * out at midnight whether it's done, at risk or broken, as liveStreak does) and
 * the next days' words in the learner's dialect.
 */
// The project has no App.Locals declaration; narrowed here rather than adding another type error.
type WidgetUser = {
	id: string;
	target_dialect?: string | null;
	current_streak?: number | null;
	streak_freezes?: number | null;
	last_activity_date?: number | null;
	timezone?: string | null;
};
type WidgetLocals = { safeGetSession(): Promise<{ session: unknown; user: WidgetUser | null }> };

export const GET: RequestHandler = async ({ locals }) => {
	const { session, user } = await (locals as unknown as WidgetLocals).safeGetSession();
	if (!session || !user) return json({ error: 'Unauthorized' }, { status: 401 });

	const dialect = user.target_dialect || FALLBACK_DIALECT;
	const { data: saved } = await supabase
		.from('saved_word')
		.select('arabic_word')
		.eq('user_id', user.id)
		.eq('dialect', dialect)
		.limit(5000);
	const savedSet = new Set((saved ?? []).map((w) => normalizeArabicText(w.arabic_word ?? '').trim()));

	const now = Date.now();
	return json({
		streak: user.current_streak ?? 0,
		freezes: user.streak_freezes ?? 0,
		lastActiveDay: user.last_activity_date ? localDayKey(user.last_activity_date, user.timezone) : null,
		words: pickDayWords(wordList(dialect), localDayKey(now, user.timezone), savedSet, DAYS),
		updatedAt: now
	});
};
