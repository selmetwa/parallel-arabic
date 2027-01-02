import { describe, expect, it } from 'vitest';
import { GUIDED_LESSONS } from '$lib/constants/lesson-tracks';
import { CEFR_LEVELS } from '$lib/constants/cefr-levels';
import commonLines from '$lib/data/guided/common.json';
import { listenOnly, ONBOARDING_LESSONS, onboardingStep, TURN } from './onboarding';
import { GuidedRunner, type CommonLines, type GuidedIO } from './runner';
import type { GuidedStep, Seg } from './types';

const files = Object.keys(import.meta.glob('../data/guided/*/*.json'));
/** Every level onboarding offers, not just the recorded ones. */
const picks = Object.keys(ONBOARDING_LESSONS).flatMap((dialect) => CEFR_LEVELS.map((level) => [dialect, level] as const));

/** Plays a section with scripted answers; returns every clip the tutor played. */
async function play(step: GuidedStep, dialect: string, heard: () => string, maxTries?: number) {
	const played: Seg[] = [];
	let turns = 0;
	const io: GuidedIO = {
		play: async (seg) => void played.push(seg),
		speak: async () => {},
		listen: async () => (turns++, new Blob(['x'])),
		transcribe: async () => heard(),
		converse: async () => ({ arabic: '', english: '', transliteration: '', missionsDone: [] }),
		waitForTap: async () => {}
	};
	await new GuidedRunner(io, commonLines as CommonLines, dialect, { onView: () => {} }, [], maxTries).run(step, 0, new AbortController().signal);
	return { played, turns };
}

describe('guided lesson counts', () => {
	it.each(Object.entries(GUIDED_LESSONS))('%s matches the recorded lessons', (dialect, { count, first }) => {
		const ids = files.filter((f) => f.includes(`/${dialect}/`) && !f.includes('/alphabet-') && !f.includes('/scenario-')).map((f) => f.split('/').pop()!.replace('.json', ''));
		expect(ids).toHaveLength(count);
		for (const id of Object.values(first)) expect(ids).toContain(id);
		expect(Object.keys(ONBOARDING_LESSONS[dialect])).toEqual(Object.keys(first));
	});
});

describe.each(picks)('onboarding lesson %s %s', (dialect, level) => {
	it('has a few Arabic answers and no role-play', async () => {
		const step = (await onboardingStep(dialect, level))!;
		const asks = step.beats.flatMap((b) => b.ask ?? []);
		expect(asks.length).toBeGreaterThanOrEqual(3);
		expect(asks.length).toBeLessThanOrEqual(4);
		expect(asks.every((a) => a.kind === 'arabic')).toBe(true);
		expect(step.roleplay).toBeUndefined();
	});

	it('moves on after one miss', async () => {
		const step = (await onboardingStep(dialect, level))!;
		const asks = step.beats.filter((b) => b.ask).length;
		expect((await play(step, dialect, () => 'كلمة غريبة جدا', 1)).turns).toBe(asks);
	});

	it('plays every answer without the microphone when only listening', async () => {
		const step = (await onboardingStep(dialect, level))!;
		const { played, turns } = await play(listenOnly(step), dialect, () => '');
		expect(turns).toBe(0);
		expect(played.filter((s) => s === TURN)).toHaveLength(step.beats.filter((b) => b.ask).length);
	});
});
