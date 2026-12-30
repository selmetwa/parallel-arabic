/**
 * Speaking-track lessons share topic IDs with the regular v2 lessons. Their
 * progress rows and resume pointer use this prefix (`speak:eg-a1-u02`) so the
 * two tracks are tracked separately without a schema change.
 */
export const SPEAK_PREFIX = 'speak:';

/** Dialects with speaking-track units uploaded. */
export const SPEAKING_DIALECTS = ['egyptian-arabic', 'levantine'];

export const supportsSpeaking = (dialect: string | null | undefined) =>
	!!dialect && SPEAKING_DIALECTS.includes(dialect);

/** They picked "Speaking" as a challenge in onboarding and their dialect has speaking units. */
export const prefersSpeaking = (challenges: unknown, dialect: string | null | undefined) =>
	Array.isArray(challenges) && challenges.includes('speaking') && supportsSpeaking(dialect);

/**
 * Where voice-led (guided) speaking lessons start at each recorded level, and how
 * many there are. A1 starts at unit 2: unit 1 is the alphabet.
 */
export const GUIDED_LESSONS: Record<string, { count: number; first: Partial<Record<string, string>> }> = {
	'egyptian-arabic': {
		count: 79,
		first: { A1: 'eg-a1-u02', A2: 'eg-a2-u01', B1: 'eg-b1-u01', B2: 'eg-b2-u01' }
	},
	levantine: {
		count: 79,
		first: { A1: 'base-a1-u02', A2: 'base-a2-u01', B1: 'base-b1-u01', B2: 'base-b2-u01' }
	}
};

/** The level voice-led lessons are taken from: B2 is the highest recorded, so C1 and C2 get that. */
export const guidedLevel = (level: string | null | undefined) =>
	level === 'C1' || level === 'C2' ? 'B2' : level || 'A1';

/** The first voice-led lesson for their level; undefined for dialects without any. */
export const guidedFirst = (dialect: string | null | undefined, level: string | null | undefined) =>
	GUIDED_LESSONS[dialect ?? '']?.first[guidedLevel(level)];
