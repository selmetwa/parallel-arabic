/**
 * Addresses that must never get an email from us (they asked to be removed).
 * Every email goes through getMailgunClient() in email.ts, which drops these
 * recipients; only a password reset they request themselves still goes out.
 *
 * Stored as SHA-256 hashes of the lowercased address, because the repo is
 * public. To add one: printf '%s' 'someone@example.com' | shasum -a 256
 */
import { createHash } from 'node:crypto';

export const SUPPRESSED_EMAIL_HASHES = new Set([
	'b4d0ac39f6c72cda6fc786bb57097cb03542851b98d92d86c2e1982b06c9323d'
]);

export const hashEmail = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex');

export function isSuppressedEmail(email: string, hashes: Set<string> = SUPPRESSED_EMAIL_HASHES): boolean {
	return hashes.has(hashEmail(email));
}

/** Recipients left after suppression; `to` may be one address or a list, with "Name <a@b>" forms. */
export function withoutSuppressed(to: string | string[], hashes: Set<string> = SUPPRESSED_EMAIL_HASHES): string[] {
	const recipients = Array.isArray(to) ? to : [to];
	return recipients.filter((r) => !isSuppressedEmail(r.match(/<([^>]+)>/)?.[1] ?? r, hashes));
}
