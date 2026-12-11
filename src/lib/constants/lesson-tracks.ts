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
