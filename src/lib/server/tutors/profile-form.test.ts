import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/email', () => ({
	isValidEmail: (v: unknown) => typeof v === 'string' && /^.+@.+$/.test(v)
}));

const { normalizeWhatsapp, parseTutorApplication, parseTutorEdit } = await import('./profile-form');

const ABOUT = 'I teach step by step, starting with the letters and sounds. '.repeat(3);
const base: Record<string, string | string[]> = {
	name: '  Sara   Ahmed ',
	country: 'Egypt',
	dialects: ['egyptian-arabic', 'fusha'],
	headline: 'Egyptian Arabic teacher for beginners',
	about: `${ABOUT}\n\nSecond paragraph about lessons.`,
	credentials: '- BA in Arabic\n\n• 5 years teaching online\n',
	email: 'Sara@Example.com',
	consent: 'on'
};
const form = (overrides: Record<string, string | string[] | undefined> = {}) => {
	const f = new FormData();
	for (const [k, v] of Object.entries({ ...base, ...overrides })) {
		if (v === undefined) continue;
		for (const item of Array.isArray(v) ? v : [v]) f.append(k, item);
	}
	return f;
};

describe('parseTutorApplication', () => {
	it('accepts a complete application and tidies it', () => {
		const r = parseTutorApplication(form());
		expect(r.ok).toBe(true);
		if (r.ok !== true) return;
		expect(r.value).toMatchObject({
			name: 'Sara Ahmed',
			firstName: 'Sara',
			email: 'sara@example.com',
			dialects: ['egyptian-arabic', 'fusha'],
			credentials: ['BA in Arabic', '5 years teaching online'],
			price: null,
			whatsapp: null
		});
		expect(r.value.about).toHaveLength(2);
	});

	it('flags the honeypot as spam', () => {
		expect(parseTutorApplication(form({ website: 'http://x' }))).toEqual({ ok: 'spam' });
	});

	it('needs consent, a dialect, a known country and enough about text', () => {
		expect(parseTutorApplication(form({ consent: undefined })).ok).toBe(false);
		expect(parseTutorApplication(form({ dialects: ['klingon'] })).ok).toBe(false);
		expect(parseTutorApplication(form({ country: 'Atlantis' })).ok).toBe(false);
		expect(parseTutorApplication(form({ about: 'Too short.' })).ok).toBe(false);
	});

	it('reads an optional price and needs a currency with it', () => {
		const ok = parseTutorApplication(form({ priceAmount: '15', priceCurrency: 'usd' }));
		expect(ok.ok === true && ok.value.price).toEqual({ amount: 15, currency: 'USD' });
		expect(parseTutorApplication(form({ priceAmount: '15' })).ok).toBe(false);
		expect(parseTutorApplication(form({ priceAmount: '0', priceCurrency: 'USD' })).ok).toBe(false);
		expect(parseTutorApplication(form({ priceAmount: '5000', priceCurrency: 'USD' })).ok).toBe(false);
	});

	it('limits qualifications', () => {
		expect(parseTutorApplication(form({ credentials: Array.from({ length: 9 }, (_, i) => `Line ${i}`).join('\n') })).ok).toBe(false);
	});
});

describe('normalizeWhatsapp', () => {
	it('keeps only digits with the country code', () => {
		expect(normalizeWhatsapp('+20 100 000-0000')).toEqual({ ok: true, value: '201000000000' });
		expect(normalizeWhatsapp('0020 1000000000')).toEqual({ ok: true, value: '201000000000' });
		expect(normalizeWhatsapp('')).toEqual({ ok: true, value: null });
	});
	it('asks for the country code when the number starts with 0', () => {
		const r = normalizeWhatsapp('01000000000');
		expect(r.ok).toBe(false);
	});
});

describe('parseTutorEdit', () => {
	it('does not need an email or consent', () => {
		expect(parseTutorEdit(form({ email: undefined, consent: undefined })).ok).toBe(true);
	});
});
