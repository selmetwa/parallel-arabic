/**
 * Nur (EESI) voices for all text-to-speech, plus country varieties for
 * Levantine and Khaleeji. Needs EESI_API_KEY (without it, speech falls back to
 * ElevenLabs) and the user.target_variety column
 * (docs/sql/2026-11-16-target-variety.sql). See docs/nur-voices-and-varieties-plan.md.
 */
export const NUR_ENABLED = true;

/**
 * Classroom (tutor workspace, docs/plans/2026-12-09-classroom.md). While false,
 * only CLASSROOM_EMAILS (and their +tag variants) can use it, as tutor or student; everyone else gets the
 * /for-tutors page and its waitlist, which stay public. Set true to open it.
 */
export const CLASSROOM_OPEN = false;
export const CLASSROOM_EMAILS = ['selmetwa@gmail.com', 'sherifliketheclash@gmail.com'];

/** Drops a "+tag" from the local part: selmetwa+tutor@gmail.com → selmetwa@gmail.com. */
const withoutPlusTag = (email: string) => email.replace(/\+[^@]*@/, '@');

/** Listed emails and their +tag variants (selmetwa+tutor@gmail.com), so one inbox can test both sides. */
export function classroomEnabledFor(email: string | null | undefined): boolean {
	if (CLASSROOM_OPEN) return true;
	return !!email && CLASSROOM_EMAILS.includes(withoutPlusTag(email.trim().toLowerCase()));
}
