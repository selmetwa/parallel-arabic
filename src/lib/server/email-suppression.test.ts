import { describe, expect, it } from 'vitest';
import { SUPPRESSED_EMAIL_HASHES, hashEmail, isSuppressedEmail, withoutSuppressed } from './email-suppression';

describe('email suppression', () => {
	const hashes = new Set([hashEmail('blocked@example.com')]);

	it('matches the address whatever the case or spacing', () => {
		expect(isSuppressedEmail(' BLOCKED@example.com ', hashes)).toBe(true);
		expect(isSuppressedEmail('someone@example.com', hashes)).toBe(false);
	});

	it('drops suppressed recipients, including "Name <address>" forms', () => {
		expect(withoutSuppressed('blocked@example.com', hashes)).toEqual([]);
		expect(withoutSuppressed(['Someone <blocked@example.com>', 'a@b.com'], hashes)).toEqual(['a@b.com']);
	});

	it('hashes like shasum -a 256 on the lowercased address', () => {
		expect(hashEmail(' A@B.com ')).toBe('fb98d44ad7501a959f3f4f4a3f004fe2d9e581ea6207e218c4b02c08a4d75adf');
	});

	it('stores full SHA-256 hashes only, never addresses', () => {
		for (const h of SUPPRESSED_EMAIL_HASHES) expect(h).toMatch(/^[0-9a-f]{64}$/);
	});
});
