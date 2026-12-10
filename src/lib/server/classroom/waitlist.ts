/** Classroom beta waitlist: tutors leave their email on /for-tutors and are approved by hand. */
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '$lib/supabaseClient';
import { isValidEmail, sendBrandedEmail } from '$lib/server/email';
import { isDialect } from '$lib/constants/dialects';

export const WAITLIST_SOURCES = ['for-tutors', 'about', 'features', 'classroom-signup'] as const;

export interface WaitlistEntry {
	email: string;
	name: string | null;
	dialects: string[];
	students_count: string | null;
	platform: string | null;
	source: string;
}

export type ParsedWaitlist = { ok: true; entry: WaitlistEntry } | { ok: false; error: string } | { ok: 'spam' };

const clip = (value: FormDataEntryValue | null, max: number) => {
	const s = typeof value === 'string' ? value.trim().slice(0, max) : '';
	return s || null;
};

/** Validates the /for-tutors form. `website` is a honeypot that people never see. */
export function parseWaitlistForm(form: FormData): ParsedWaitlist {
	if (clip(form.get('website'), 200)) return { ok: 'spam' };

	const email = (clip(form.get('email'), 255) ?? '').toLowerCase();
	if (!isValidEmail(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { ok: false, error: 'Enter a valid email address.' };
	}

	const source = clip(form.get('source'), 40) ?? 'for-tutors';
	return {
		ok: true,
		entry: {
			email,
			name: clip(form.get('name'), 120),
			dialects: form.getAll('dialects').filter(isDialect),
			students_count: clip(form.get('students_count'), 40),
			platform: clip(form.get('platform'), 120),
			source: (WAITLIST_SOURCES as readonly string[]).includes(source) ? source : 'for-tutors'
		}
	};
}

/** Saves the entry once per email. Returns true when it is new. */
export async function addToWaitlist(entry: WaitlistEntry): Promise<boolean> {
	const { data, error } = await supabase
		.from('tutor_waitlist')
		.upsert({ id: uuidv4(), ...entry, created_at: Date.now() }, { onConflict: 'email', ignoreDuplicates: true })
		.select('id');
	if (error) throw new Error(`Failed to join the waitlist: ${error.message}`);
	return (data?.length ?? 0) > 0;
}

export async function getWaitlistEntry(email: string) {
	const { data } = await supabase
		.from('tutor_waitlist')
		.select('id, email, approved_at')
		.eq('email', email.trim().toLowerCase())
		.maybeSingle();
	return data as { id: string; email: string; approved_at: number | null } | null;
}

export async function isApprovedTutorEmail(email: string | null | undefined): Promise<boolean> {
	if (!email) return false;
	return !!(await getWaitlistEntry(email))?.approved_at;
}

export function sendWaitlistConfirmation(email: string) {
	return sendBrandedEmail(email, {
		subject: "You're on the Classroom waitlist",
		heading: "You're on the list",
		paragraphs: [
			'Thanks for your interest in Classroom, the free workspace for Arabic tutors on Parallel Arabic.',
			"We're letting tutors in a few at a time while it's in beta. We'll email you as soon as your spot is ready.",
			'In the meantime, reply to this email if you have questions or want to tell us how you teach.'
		],
		cta: { label: 'See what Classroom does', path: '/for-tutors' }
	});
}

export function sendTutorApprovedEmail(email: string) {
	return sendBrandedEmail(email, {
		subject: 'Your Classroom spot is ready',
		heading: 'Welcome to Classroom',
		paragraphs: [
			"Your spot in the Classroom beta is ready. Create your tutor account with this email address and you can add your first student in a minute.",
			'Tutor accounts are separate from learner accounts, so use this address when you sign up.'
		],
		cta: { label: 'Create your tutor account', path: `/classroom/signup?email=${encodeURIComponent(email)}` }
	});
}

/** Email a student their invite link. */
export function sendClassInviteEmail(to: string, tutorName: string, token: string) {
	return sendBrandedEmail(to, {
		subject: `${tutorName} added you to their class on Parallel Arabic`,
		heading: 'You have a class to join',
		paragraphs: [
			`${tutorName} uses Parallel Arabic Classroom to turn your lesson notes into practice: a clean sheet of every word and grammar point, homework built from that class, and a chat that sticks to what you learned.`,
			"It's free for you. Join with a new or existing Parallel Arabic account."
		],
		cta: { label: 'Join the class', path: `/classroom/join/${token}` }
	});
}
