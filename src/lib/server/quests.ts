import { supabase } from '$lib/supabaseClient';
import { awardXp } from '$lib/helpers/award-xp';
import { localDayKey, MAX_FREEZES } from '$lib/helpers/streak';
import { QUEST_DAYS_FOR_FREEZE, rewardDecision, weekStartKey, type QuestsState } from '$lib/constants/quests';
import { loadToday, type TodayUser } from '$lib/server/today-path';

/** Claimed days this week. Empty if the quest_claim table isn't there yet. */
async function claimsThisWeek(userId: string, dayKey: string): Promise<string[]> {
	const { data, error } = await supabase
		.from('quest_claim')
		.select('day_key')
		.eq('user_id', userId)
		.gte('day_key', weekStartKey(dayKey));
	if (error) return [];
	return (data ?? []).map((r) => r.day_key as string);
}

/** Today's reward state: paid yet, and how many days this week count toward a freeze. */
export async function loadQuests(user: TodayUser): Promise<QuestsState> {
	const dayKey = localDayKey(Date.now(), user.timezone);
	const claims = await claimsThisWeek(user.id, dayKey);
	return {
		claimed: claims.includes(dayKey),
		weekClaims: claims.length,
		daysForFreeze: QUEST_DAYS_FOR_FREEZE
	};
}

export interface ClaimResult {
	ok: boolean;
	alreadyClaimed?: boolean;
	xpAwarded?: number;
	freezeEarned?: boolean;
	weekClaims?: number;
}

/**
 * Pays today's reward once, after checking on the server that today's path is
 * done: bonus XP, and a streak freeze on the week's QUEST_DAYS_FOR_FREEZE-th day.
 */
export async function claimQuests(user: TodayUser, isSubscribed: boolean): Promise<ClaimResult> {
	const [today, state, held] = await Promise.all([
		loadToday(user, isSubscribed),
		loadQuests(user),
		supabase.from('user').select('streak_freezes').eq('id', user.id).single()
	]);
	const freezesHeld = held.data?.streak_freezes ?? 0;
	const decision = rewardDecision({
		pathDone: today.path.allDone,
		claimedToday: state.claimed,
		weekClaims: state.weekClaims,
		freezesHeld,
		maxFreezes: MAX_FREEZES
	});
	if (state.claimed) return { ok: true, alreadyClaimed: true, weekClaims: state.weekClaims };
	if (!decision.pay) return { ok: false };

	const now = Date.now();
	const { error } = await supabase
		.from('quest_claim')
		.insert({ user_id: user.id, day_key: localDayKey(now, user.timezone), claimed_at: now });
	if (error) {
		// 23505: claimed a moment ago, from another tab.
		if (error.code === '23505') return { ok: true, alreadyClaimed: true, weekClaims: state.weekClaims };
		console.error('Could not record the daily reward claim:', error);
		return { ok: false };
	}

	const xp = await awardXp(user.id, 'quests_bonus', supabase);

	let freezeEarned = false;
	if (decision.freeze) {
		const { error: freezeError } = await supabase
			.from('user')
			.update({ streak_freezes: freezesHeld + 1 })
			.eq('id', user.id);
		freezeEarned = !freezeError;
	}

	return { ok: true, xpAwarded: xp.success ? xp.xpAwarded : 0, freezeEarned, weekClaims: state.weekClaims + 1 };
}
