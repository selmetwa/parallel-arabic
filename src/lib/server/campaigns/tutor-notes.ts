/**
 * The Tutor Notes launch email, to learners who get emails and have used the
 * app recently (AUDIENCES; subscribers always). Subscribers
 * already have it, so theirs goes straight to adding notes; everyone else gets
 * the landing page, which explains it and has the sign-up.
 */
import { supabase } from '$lib/supabaseClient';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { isValidEmail, sendBrandedEmail, type BrandedEmail } from '$lib/server/email';
import { isExcludedEmail } from './annual-offer';

export interface TutorNotesRecipient {
	email: string;
	subscribed: boolean;
}

const PAGE = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Who gets the email, by when they last used the app. Subscribers are always included. */
export const AUDIENCES = {
	'90d': { label: 'Active in the last 90 days', days: 90 },
	'180d': { label: 'Active in the last 6 months', days: 180 },
	'365d': { label: 'Active in the last year', days: 365 },
	ever: { label: 'Active at any point', days: Infinity },
	all: { label: 'Everyone, including people who never used the app', days: null }
} as const;

export type Audience = keyof typeof AUDIENCES;
export const DEFAULT_AUDIENCE: Audience = '365d';

export const isAudience = (v: unknown): v is Audience => typeof v === 'string' && v in AUDIENCES;

/** Whether someone last active at `lastActivity` (ms, or null if never) is in the audience. */
export function inAudience(audience: Audience, lastActivity: number | null, subscribed: boolean, now = Date.now()): boolean {
	const { days } = AUDIENCES[audience];
	if (subscribed || days === null) return true;
	if (!lastActivity) return false;
	return days === Infinity || lastActivity > now - days * DAY_MS;
}

/** Notifications on, a valid address, not a tutor account (Classroom is theirs), not excluded, in the audience. */
export async function getTutorNotesRecipients(audience: Audience = DEFAULT_AUDIENCE): Promise<TutorNotesRecipient[]> {
	const rows: {
		email: string | null;
		is_subscriber: boolean | null;
		subscription_end_date: number | null;
		account_type: string | null;
		last_activity_date: number | null;
	}[] = [];

	for (let from = 0; ; from += PAGE) {
		const { data, error } = await supabase
			.from('user')
			.select('email, is_subscriber, subscription_end_date, account_type, last_activity_date')
			.eq('email_notifications_enabled', true)
			.order('id')
			.range(from, from + PAGE - 1);
		if (error) throw new Error(`Failed to load users: ${error.message}`);
		rows.push(...(data ?? []));
		if (!data || data.length < PAGE) break;
	}

	const now = Date.now();
	const seen = new Set<string>();
	const recipients: TutorNotesRecipient[] = [];
	for (const row of rows) {
		const email = row.email?.trim();
		if (!email || !isValidEmail(email) || isExcludedEmail(email)) continue;
		if (row.account_type === 'tutor') continue;
		const subscribed = checkUserSubscription({ ...row, email });
		if (!inAudience(audience, row.last_activity_date, subscribed, now)) continue;
		const key = email.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		recipients.push({ email, subscribed });
	}
	return recipients;
}

export function buildTutorNotesEmail(subscribed: boolean): BrandedEmail {
	return {
		subject: 'Got a tutor? Turn your class notes into practice',
		heading: 'Practice what your tutor taught you',
		image: {
			path: '/images/email/tutor-notes-banner.png',
			alt: 'Notes from an Arabic lesson turned into a word list, ready for a lesson, quiz, games, a story and the AI Tutor',
			width: 1200,
			height: 829
		},
		paragraphs: [
			'If you take Arabic lessons with a tutor, you probably have a page of notes from every class. Most of us never open them again.',
			'Now you can paste those notes into Parallel Arabic, or upload the doc or a photo of the page. Every word and grammar point is pulled out, you keep the ones you want, and they turn into:',
			'It works with notes from italki, Preply, a teacher at home or a class at school, in Egyptian, Levantine, Darija, Iraqi, Gulf, Saudi and Modern Standard Arabic. Messy is fine: tables, slashes and half sentences all work.',
			subscribed
				? "It's already part of your subscription. Bring the notes from your last class and you'll have a quiz to take in about a minute."
				: 'Tutor Notes is part of Parallel Arabic Pro. Have a look at how it works, and bring the notes from your last class.'
		],
		stats: [
			'A lesson, and every word in your review deck',
			'A 5-minute quiz and four word games',
			'A short story that uses your words',
			'A chat with the AI Tutor that sticks to your class',
			'A one-page sheet for your next lesson'
		],
		cta: subscribed
			? { label: 'Add your notes', path: '/notes/new' }
			: { label: 'See how it works', path: '/features/tutor-notes' }
	};
}

const BATCH_SIZE = 50;
const BATCH_PAUSE_MS = 1000;

/** Sends in small batches. Returns how many sent and which addresses failed. */
export async function sendTutorNotesEmails(recipients: TutorNotesRecipient[]) {
	let sent = 0;
	const failed: string[] = [];
	for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
		const batch = recipients.slice(i, i + BATCH_SIZE);
		const results = await Promise.allSettled(
			batch.map((r) =>
				isExcludedEmail(r.email)
					? Promise.reject(new Error('excluded'))
					: sendBrandedEmail(r.email, buildTutorNotesEmail(r.subscribed))
			)
		);
		results.forEach((res, j) => {
			if (res.status === 'fulfilled') sent++;
			else failed.push(batch[j].email);
		});
		if (i + BATCH_SIZE < recipients.length) await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
	}
	return { sent, failed };
}
