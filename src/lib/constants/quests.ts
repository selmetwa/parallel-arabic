/**
 * The daily reward for finishing today's path (src/lib/helpers/today-path.ts):
 * bonus XP once a day, and a streak freeze after QUEST_DAYS_FOR_FREEZE such days
 * in one week. Side quests were removed (docs/plans/2026-12-17-course-first-ui.md);
 * claims still live in the quest_claim table.
 */

/** Days in one week with today's path done that earn a streak freeze. */
export const QUEST_DAYS_FOR_FREEZE = 5;

/** "2026-11-23", the Monday of the week holding `dayKey`. */
export function weekStartKey(dayKey: string): string {
	const [y, m, d] = dayKey.split('-').map(Number);
	const date = new Date(Date.UTC(y, m - 1, d));
	const back = (date.getUTCDay() + 6) % 7;
	date.setUTCDate(date.getUTCDate() - back);
	return date.toISOString().slice(0, 10);
}

export interface QuestsState {
	/** Today's reward is already paid. */
	claimed: boolean;
	/** Days this week (Monday on) with the reward claimed, today included. */
	weekClaims: number;
	daysForFreeze: number;
}

export interface RewardDecision {
	/** Pay today's bonus XP. */
	pay: boolean;
	/** Also give a streak freeze. */
	freeze: boolean;
}

/**
 * Whether to pay today's reward: only once the path is done and only once a
 * day, with a freeze on the week's QUEST_DAYS_FOR_FREEZE-th day, while they
 * hold fewer than the most allowed.
 */
export function rewardDecision(r: {
	pathDone: boolean;
	claimedToday: boolean;
	/** Claimed days this week before today. */
	weekClaims: number;
	freezesHeld: number;
	maxFreezes: number;
}): RewardDecision {
	if (!r.pathDone || r.claimedToday) return { pay: false, freeze: false };
	const freeze = r.weekClaims + 1 === QUEST_DAYS_FOR_FREEZE && r.freezesHeld < r.maxFreezes;
	return { pay: true, freeze };
}
