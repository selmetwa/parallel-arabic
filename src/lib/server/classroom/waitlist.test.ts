import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabaseClient', () => ({ supabase: {} }));
vi.mock('$lib/server/email', () => ({
	isValidEmail: (e: unknown) => typeof e === 'string' && e.length <= 255 && /^.+@.+$/.test(e),
	sendBrandedEmail: async () => ({})
}));

const { parseWaitlistForm } = await import('./waitlist');

function form(fields: Record<string, string | string[]>) {
	const f = new FormData();
	for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) f.append(k, x);
	return f;
}

describe('parseWaitlistForm', () => {
	it('accepts an email and normalises it', () => {
		const r = parseWaitlistForm(form({ email: '  Tutor@Example.COM ' }));
		expect(r).toMatchObject({ ok: true, entry: { email: 'tutor@example.com', source: 'for-tutors' } });
	});

	it('rejects a missing or invalid email', () => {
		expect(parseWaitlistForm(form({})).ok).toBe(false);
		expect(parseWaitlistForm(form({ email: 'nope' })).ok).toBe(false);
		expect(parseWaitlistForm(form({ email: 'a@b' })).ok).toBe(false);
	});

	it('flags the honeypot as spam', () => {
		expect(parseWaitlistForm(form({ email: 'a@b.co', website: 'http://spam' })).ok).toBe('spam');
	});

	it('keeps only known dialects and known sources', () => {
		const r = parseWaitlistForm(
			form({ email: 'a@b.co', dialects: ['levantine', 'klingon', 'darija'], source: 'evil' })
		);
		expect(r).toMatchObject({ ok: true, entry: { dialects: ['levantine', 'darija'], source: 'for-tutors' } });
		const about = parseWaitlistForm(form({ email: 'a@b.co', source: 'about' }));
		expect(about).toMatchObject({ ok: true, entry: { source: 'about' } });
	});

	it('turns blank optional fields into null', () => {
		const r = parseWaitlistForm(form({ email: 'a@b.co', name: '   ', platform: 'Preply' }));
		expect(r).toMatchObject({ ok: true, entry: { name: null, platform: 'Preply', students_count: null } });
	});
});
