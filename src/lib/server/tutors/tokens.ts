/**
 * Tokens for the links tutors get by email (confirm the application, edit the profile). Only the
 * sha256 hash is stored, so a leaked table can't be used to take over a profile.
 */
import { createHash, randomBytes } from 'node:crypto';

export function newToken(): string {
	return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

/** A token as it arrives in a URL: base64url, the length newToken() makes. */
export function isTokenShaped(token: unknown): token is string {
	return typeof token === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(token);
}
