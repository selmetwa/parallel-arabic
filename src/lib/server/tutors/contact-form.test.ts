import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/email', () => ({
	isValidEmail: (v: unknown) => typeof v === 'string' && /^.+@.+$/.test(v)
}));

const { parseEnquiryForm } = await import('./contact-form');

const form = (fields: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(fields)) f.set(k, v);
	return f;
};
const valid = {
	tutor: 'maryam',
	name: 'Sam',
	email: 'Sam@Example.com',
	message: 'I am a beginner and want to read the Quran.'
};

describe('parseEnquiryForm', () => {
	it('accepts a complete enquiry and lowercases the email', () => {
		expect(parseEnquiryForm(form(valid))).toEqual({
			ok: true,
			enquiry: { slug: 'maryam', name: 'Sam', email: 'sam@example.com', message: valid.message }
		});
	});
	it('flags the honeypot as spam', () => {
		expect(parseEnquiryForm(form({ ...valid, website: 'http://spam' }))).toEqual({ ok: 'spam' });
	});
	it('rejects a missing name, a bad email or a too-short message', () => {
		expect(parseEnquiryForm(form({ ...valid, name: ' ' })).ok).toBe(false);
		expect(parseEnquiryForm(form({ ...valid, email: 'nope@x' })).ok).toBe(false);
		expect(parseEnquiryForm(form({ ...valid, message: 'hi' })).ok).toBe(false);
	});
});
