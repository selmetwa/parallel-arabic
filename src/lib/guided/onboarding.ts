/**
 * The one-minute taste of a guided lesson in onboarding
 * (docs/plans/2026-12-30-guided-onboarding.md): a few beats from the start of a
 * recorded lesson, so there's nothing extra to record.
 */
import type { CefrLevel } from '$lib/constants/cefr-levels';
import { guidedLevel } from '$lib/constants/lesson-tracks';
import type { GuidedScript, GuidedStep, Seg } from './types';

/** Beats from the lesson's first section. Only ones that make sense on their own. */
export const ONBOARDING_LESSONS: Record<string, Partial<Record<CefrLevel, { topicId: string; beats: number[] }>>> = {
	'egyptian-arabic': {
		A1: { topicId: 'eg-a1-u02', beats: [3, 4, 5, 6, 7, 11] },
		A2: { topicId: 'eg-a2-u09', beats: [0, 1, 2, 3] },
		B1: { topicId: 'eg-b1-u05', beats: [0, 1, 2, 3] },
		B2: { topicId: 'eg-b2-u09', beats: [0, 1, 2] }
	},
	levantine: {
		A1: { topicId: 'base-a1-u02', beats: [3, 4, 5, 6, 7, 8] },
		A2: { topicId: 'base-a2-u10', beats: [0, 2, 3, 4] },
		B1: { topicId: 'base-b1-u05', beats: [0, 1, 2] },
		B2: { topicId: 'base-b2-u09', beats: [0, 1, 2] }
	},
	fusha: {
		A1: { topicId: 'base-a1-u02', beats: [3, 4, 5, 6, 7] },
		A2: { topicId: 'base-a2-u10', beats: [0, 1, 2] },
		B1: { topicId: 'base-b1-u05', beats: [0, 1, 2] },
		B2: { topicId: 'base-b2-u09', beats: [0, 1, 2] }
	},
	darija: {
		A1: { topicId: 'base-a1-u02', beats: [3, 4, 5, 6, 7] },
		A2: { topicId: 'base-a2-u10', beats: [0, 1, 2, 3] },
		B1: { topicId: 'base-b1-u05', beats: [0, 1, 2] },
		B2: { topicId: 'base-b2-u09', beats: [0, 1, 2] }
	},
	iraqi: {
		A1: { topicId: 'base-a1-u02', beats: [3, 4, 5, 6, 7, 8] },
		A2: { topicId: 'base-a2-u10', beats: [0, 1, 2, 3] },
		B1: { topicId: 'base-b1-u05', beats: [0, 1, 2] },
		B2: { topicId: 'base-b2-u09', beats: [0, 1, 2] }
	},
	khaleeji: {
		A1: { topicId: 'base-a1-u02', beats: [3, 4, 5, 6, 7, 8] },
		A2: { topicId: 'base-a2-u10', beats: [0, 1, 2, 3] },
		B1: { topicId: 'base-b1-u05', beats: [0, 1, 2] },
		B2: { topicId: 'base-b2-u09', beats: [0, 1, 2] }
	}
};

const CHIME: Seg = { clip: 'chime', text: '♪', lang: 'en' };
/** Not a recording: the "your turn" sound, then quiet to speak in. */
export const TURN: Seg = { clip: 'turn', text: 'Say it out loud', lang: 'en' };
export const TURN_MS = 2600;

const YOUR_TURN = {
	say: [{ clip: '3a59edefae0d39ce', text: "When you hear this sound, it's your turn to speak.", lang: 'en' as const }, CHIME]
};

// Listed one by one so the browser build doesn't get a file for every lesson.
const scripts = import.meta.glob<GuidedScript>(
	[
		'../data/guided/egyptian-arabic/eg-{a1-u02,a2-u09,b1-u05,b2-u09}.json',
		'../data/guided/levantine/base-{a1-u02,a2-u10,b1-u05,b2-u09}.json',
		'../data/guided/fusha/base-{a1-u02,a2-u10,b1-u05,b2-u09}.json',
		'../data/guided/darija/base-{a1-u02,a2-u10,b1-u05,b2-u09}.json',
		'../data/guided/iraqi/base-{a1-u02,a2-u10,b1-u05,b2-u09}.json',
		'../data/guided/khaleeji/base-{a1-u02,a2-u10,b1-u05,b2-u09}.json'
	],
	{ import: 'default' }
);

/** The section to play, or null for a dialect without guided lessons. */
export async function onboardingStep(dialect: string, level: CefrLevel): Promise<GuidedStep | null> {
	const pick = ONBOARDING_LESSONS[dialect]?.[guidedLevel(level) as CefrLevel];
	const load = pick && scripts[`../data/guided/${dialect}/${pick.topicId}.json`];
	if (!load) return null;
	const { steps } = await load();
	return { type: 'guided', title: steps[0].title, beats: [YOUR_TURN, ...pick.beats.map((i) => steps[0].beats[i])] };
}

/** The same section without the microphone: a quiet moment for each answer, then the answer. */
export function listenOnly(step: GuidedStep): GuidedStep {
	return {
		...step,
		beats: step.beats.flatMap(({ ask, ...beat }) => {
			if (!ask) return [beat];
			if (!ask.recall) return [{ ...beat, say: [...beat.say, TURN] }];
			// Asked from memory: keep the phrase off screen until they've had a go.
			return [
				{ say: [...beat.say, TURN], note: beat.note },
				{ say: [ask.normal], phrase: ask.phrase }
			];
		})
	};
}
