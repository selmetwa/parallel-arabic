/**
 * Addresses that must never get an email from us (they asked to be removed).
 * Every email goes through getMailgunClient() in email.ts, which drops these
 * recipients; only a password reset they request themselves still goes out.
 *
 * The list is the SUPPRESSED_EMAILS env var (comma-separated), not code: the
 * repo is public, and these are people's addresses.
 */
import { env } from '$env/dynamic/private';

export function parseSuppressionList(raw: string | undefined): Set<string> {
	return new Set(
		(raw ?? '')
			.split(',')
			.map((e) => e.trim().toLowerCase())
			.filter(Boolean)
	);
}

const suppressed = () => parseSuppressionList(env.SUPPRESSED_EMAILS);

export function isSuppressedEmail(email: string, list: Set<string> = suppressed()): boolean {
	return list.has(email.trim().toLowerCase());
}

/** Recipients left after suppression; `to` may be one address or a list, with "Name <a@b>" forms. */
export function withoutSuppressed(to: string | string[], list: Set<string> = suppressed()): string[] {
	const recipients = Array.isArray(to) ? to : [to];
	return recipients.filter((r) => !isSuppressedEmail(r.match(/<([^>]+)>/)?.[1] ?? r, list));
}
