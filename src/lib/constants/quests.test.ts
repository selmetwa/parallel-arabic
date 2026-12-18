import { describe, expect, it } from 'vitest';
import { QUEST_DAYS_FOR_FREEZE, rewardDecision, weekStartKey } from './quests';

const base = { pathDone: true, claimedToday: false, weekClaims: 0, freezesHeld: 0, maxFreezes: 2 };

describe('rewardDecision', () => {
	it('pays once today’s path is done', () => {
		expect(rewardDecision(base)).toEqual({ pay: true, freeze: false });
	});

	it('pays nothing before the path is done', () => {
		expect(rewardDecision({ ...base, pathDone: false })).toEqual({ pay: false, freeze: false });
	});

	it('pays once a day', () => {
		expect(rewardDecision({ ...base, claimedToday: true })).toEqual({ pay: false, freeze: false });
	});

	it('adds a streak freeze on the fifth day of the week', () => {
		expect(rewardDecision({ ...base, weekClaims: QUEST_DAYS_FOR_FREEZE - 2 }).freeze).toBe(false);
		expect(rewardDecision({ ...base, weekClaims: QUEST_DAYS_FOR_FREEZE - 1 })).toEqual({ pay: true, freeze: true });
		expect(rewardDecision({ ...base, weekClaims: QUEST_DAYS_FOR_FREEZE }).freeze).toBe(false);
	});

	it('gives no freeze past the most they can hold', () => {
		expect(rewardDecision({ ...base, weekClaims: QUEST_DAYS_FOR_FREEZE - 1, freezesHeld: 2 })).toEqual({ pay: true, freeze: false });
	});
});

describe('weekStartKey', () => {
	it('finds the Monday', () => {
		expect(weekStartKey('2026-11-24')).toBe('2026-11-23'); // Tuesday
		expect(weekStartKey('2026-11-23')).toBe('2026-11-23'); // Monday
		expect(weekStartKey('2026-11-29')).toBe('2026-11-23'); // Sunday
		expect(weekStartKey('2026-12-01')).toBe('2026-11-30');
	});
});
