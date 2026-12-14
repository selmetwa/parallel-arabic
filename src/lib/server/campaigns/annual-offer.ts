import { supabase } from '$lib/supabaseClient';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { OFFERS } from '$lib/constants/pricing';
import { formatDialectName } from '$lib/utils/seo';
import { isValidEmail, sendBrandedEmail, type BrandedEmail } from '$lib/server/email';

/** Never email these, whatever else is true. Matched case-insensitively against the address. */
const EXCLUDED_EMAIL_SUBSTRINGS = ['whalley'];

export function isExcludedEmail(email: string): boolean {
	const lower = email.toLowerCase();
	return EXCLUDED_EMAIL_SUBSTRINGS.some((s) => lower.includes(s));
}

export type OfferEmailKind = 'launch' | 'reminder';

export interface OfferRecipient {
	email: string;
	targetDialect: string | null;
}

const PAGE = 1000;

/**
 * Free accounts that can receive the ANNUAL40 email: notifications on, no active
 * subscription or whitelist, not a tutor account, and not excluded. Run again for
 * the reminder: anyone who claimed the offer now has a subscription and drops out.
 */
export async function getOfferRecipients(): Promise<OfferRecipient[]> {
	const rows: {
		email: string | null;
		is_subscriber: boolean | null;
		subscription_end_date: number | null;
		target_dialect: string | null;
		account_type: string | null;
	}[] = [];

	for (let from = 0; ; from += PAGE) {
		const { data, error } = await supabase
			.from('user')
			.select('email, is_subscriber, subscription_end_date, target_dialect, account_type')
			.eq('email_notifications_enabled', true)
			.order('id')
			.range(from, from + PAGE - 1);
		if (error) throw new Error(`Failed to load users: ${error.message}`);
		rows.push(...(data ?? []));
		if (!data || data.length < PAGE) break;
	}

	const seen = new Set<string>();
	const recipients: OfferRecipient[] = [];
	for (const row of rows) {
		const email = row.email?.trim();
		if (!email || !isValidEmail(email) || isExcludedEmail(email)) continue;
		if (row.account_type === 'tutor') continue;
		if (checkUserSubscription({ ...row, email })) continue;
		const key = email.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		recipients.push({ email, targetDialect: row.target_dialect });
	}
	return recipients;
}

export function buildOfferEmail(kind: OfferEmailKind, targetDialect: string | null): BrandedEmail {
	const offer = OFFERS.annual40;
	const dialect = targetDialect ? formatDialectName(targetDialect) : 'Arabic';
	const cta = { label: `Get ${offer.percentOff}% off`, path: '/pricing/offer/annual40' };

	if (kind === 'reminder') {
		return {
			subject: `Last few days: ${offer.percentOff}% off a year of Parallel Arabic`,
			heading: `${offer.percentOff}% off ends ${offer.deadlineLabel}`,
			paragraphs: [
				`A quick reminder: a full year of Premium is ${offer.firstYearPrice} until ${offer.deadlineLabel}. After that it goes back to $96.`,
				`If ${dialect} is on your list for 2027, this is the cheapest it will be.`
			],
			cta
		};
	}

	return {
		subject: `${offer.percentOff}% off a year of ${dialect}`,
		heading: `A year of ${dialect} for ${offer.firstYearPrice}`,
		paragraphs: [
			`You signed up to learn ${dialect} with Parallel Arabic. If 2027 is the year you want to actually speak it, here's a push: ${offer.percentOff}% off your first year of Premium, which gets you:`,
			`That's ${offer.firstYearPrice} for the whole year instead of $96, about $4.80 a month. The offer ends ${offer.deadlineLabel}.`
		],
		stats: [
			'Every dialect, with a speaking course from A1 to C2',
			'Stories, games and spaced review',
			'A tutor that listens and corrects you'
		],
		cta
	};
}

const BATCH_SIZE = 50;
const BATCH_PAUSE_MS = 1000;

/** Sends in small batches. Returns how many sent and which addresses failed. */
export async function sendOfferEmails(kind: OfferEmailKind, recipients: OfferRecipient[]) {
	let sent = 0;
	const failed: string[] = [];
	for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
		const batch = recipients.slice(i, i + BATCH_SIZE);
		const results = await Promise.allSettled(
			batch.map((r) => {
				// Belt and braces: the exclusion is checked again at send time.
				if (isExcludedEmail(r.email)) return Promise.reject(new Error('excluded'));
				return sendBrandedEmail(r.email, buildOfferEmail(kind, r.targetDialect));
			})
		);
		results.forEach((res, j) => {
			if (res.status === 'fulfilled') sent++;
			else failed.push(batch[j].email);
		});
		if (i + BATCH_SIZE < recipients.length) await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
	}
	return { sent, failed };
}
