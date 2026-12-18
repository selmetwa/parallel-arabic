import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { loadToday } from '$lib/server/today-path';
import { loadQuests } from '$lib/server/quests';
import { liveStreakOf } from '$lib/helpers/streak';

/** Today's path and its reward state, for the tracker, plus the streak badge. */
export const GET: RequestHandler = async ({ locals: { safeGetSession } }) => {
	const { session, user } = await safeGetSession();
	if (!session || !user) return json({ error: 'Unauthorized' }, { status: 401 });

	const today = await loadToday(user, checkUserSubscription(user));
	return json({
		path: today.path,
		quests: await loadQuests(user),
		streak: liveStreakOf(user)
	});
};
