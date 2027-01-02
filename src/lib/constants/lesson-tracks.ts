import { GUIDED_OPEN, guidedEnabledFor } from '$lib/constants/feature-flags';

/**
 * Speaking-track lessons share topic IDs with the regular v2 lessons. Their
 * progress rows and resume pointer use this prefix (`speak:eg-a1-u02`) so the
 * two tracks are tracked separately without a schema change.
 */
export const SPEAK_PREFIX = 'speak:';

/** Dialects with written speaking-track units uploaded. Fusha's, Darija's, Iraqi's and Khaleeji's are voice-led only: see GUIDED_LESSONS. */
export const SPEAKING_DIALECTS = ['egyptian-arabic', 'levantine'];

export const supportsSpeaking = (dialect: string | null | undefined) =>
	!!dialect && (SPEAKING_DIALECTS.includes(dialect) || (GUIDED_OPEN && dialect in GUIDED_LESSONS));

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
	},
	fusha: {
		count: 79,
		first: { A1: 'base-a1-u02', A2: 'base-a2-u01', B1: 'base-b1-u01', B2: 'base-b2-u01' }
	},
	darija: {
		count: 79,
		first: { A1: 'base-a1-u02', A2: 'base-a2-u01', B1: 'base-b1-u01', B2: 'base-b2-u01' }
	},
	iraqi: {
		count: 79,
		first: { A1: 'base-a1-u02', A2: 'base-a2-u01', B1: 'base-b1-u01', B2: 'base-b2-u01' }
	},
	khaleeji: {
		count: 79,
		first: { A1: 'base-a1-u02', A2: 'base-a2-u01', B1: 'base-b1-u01', B2: 'base-b2-u01' }
	}
};

/** No regular lessons, so always the speaking track, whatever tab they chose in another dialect. */
export const isSpeakingOnly = (dialect: string | null | undefined) => dialect === 'darija';

/** The level voice-led lessons are taken from: B2 is the highest recorded, so C1 and C2 get that. */
export const guidedLevel = (level: string | null | undefined) =>
	level === 'C1' || level === 'C2' ? 'B2' : level || 'A1';

/** The first voice-led lesson for their level; undefined for dialects without any. */
export const guidedFirst = (dialect: string | null | undefined, level: string | null | undefined) =>
	GUIDED_LESSONS[dialect ?? '']?.first[guidedLevel(level)];

export type Track = 'lessons' | 'speaking';

export interface TrackUser {
	email?: string | null;
	learning_challenges?: unknown;
	preferred_track?: string | null;
}

/**
 * The track to open when nothing asks for one: the tab they last chose, else
 * speaking wherever the dialect has it. Until voice-led lessons launch, that
 * default is only for people who have them or who picked "Speaking" in
 * onboarding. The course page always opens this way. Home passes
 * `hasCompletedLessons`, so its next lesson stays in the regular lessons for
 * anyone already part-way through them, until they switch.
 */
export function defaultTrack(
	user: TrackUser | null | undefined,
	dialect: string | null | undefined,
	hasCompletedLessons = false
): Track {
	if (!supportsSpeaking(dialect)) return 'lessons';
	if (isSpeakingOnly(dialect)) return 'speaking';
	if (user?.preferred_track === 'speaking' || user?.preferred_track === 'lessons') return user.preferred_track;
	if (prefersSpeaking(user?.learning_challenges, dialect)) return 'speaking';
	return guidedEnabledFor(user?.email) && !hasCompletedLessons ? 'speaking' : 'lessons';
}

/** Whether they chose the other tab since this lesson, or the dialect no longer has the lesson's track. */
export const leftTrack = (user: TrackUser, dialect: string, lessonTrack: Track) =>
	isSpeakingOnly(dialect) ? lessonTrack === 'lessons' : supportsSpeaking(dialect) && !!user.preferred_track && user.preferred_track !== lessonTrack;
