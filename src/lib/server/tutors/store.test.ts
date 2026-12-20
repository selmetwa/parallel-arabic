import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabaseClient', () => ({
	supabase: {
		storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.test/${p}` } }) }) }
	}
}));
vi.mock('$lib/server/redis', () => ({
	CACHE_KEYS: { TUTORS_APPROVED: 'tutors:approved' },
	CACHE_TTL: { TUTORS_APPROVED: 600 },
	getCached: vi.fn(),
	setCached: vi.fn(),
	deleteCached: vi.fn()
}));

const { countByDialect, toTutor } = await import('./store');
type Row = Parameters<typeof toTutor>[0];

const row: Row = {
	id: 'id-1',
	slug: 'sara-ahmed',
	status: 'approved',
	name: 'Sara Ahmed',
	first_name: 'Sara',
	country: 'Egypt',
	dialects: ['egyptian-arabic'],
	headline: 'Egyptian Arabic teacher',
	about: ['Paragraph one.'],
	credentials: [],
	photo_path: null,
	price_amount: null,
	price_currency: null,
	job_title: null,
	alumni_of: null,
	works_for: null,
	pending_changes: null,
	confirm_expires_at: null,
	email_confirmed_at: null,
	approved_at: null,
	reviewed_note: null,
	created_at: '',
	updated_at: ''
};

describe('toTutor', () => {
	it('maps the public fields and leaves out what is empty', () => {
		const t = toTutor(row);
		expect(t).toEqual({
			slug: 'sara-ahmed',
			name: 'Sara Ahmed',
			firstName: 'Sara',
			from: 'Egypt',
			dialects: ['egyptian-arabic'],
			headline: 'Egyptian Arabic teacher',
			about: ['Paragraph one.'],
			credentials: []
		});
	});

	it('turns a numeric price string into a number and builds the photo URL', () => {
		const t = toTutor({ ...row, price_amount: '15.50', price_currency: 'USD', photo_path: 'id-1/a.webp', alumni_of: 'Cairo University' });
		expect(t.price).toEqual({ amount: 15.5, currency: 'USD' });
		expect(t.photoUrl).toBe('https://cdn.test/id-1/a.webp');
		expect(t.alumniOf).toBe('Cairo University');
	});
});

describe('countByDialect', () => {
	it('counts tutors per dialect', () => {
		const a = toTutor({ ...row, dialects: ['fusha', 'egyptian-arabic'] });
		const b = toTutor({ ...row, slug: 'b', dialects: ['egyptian-arabic'] });
		expect(countByDialect([a, b])).toEqual({ fusha: 1, 'egyptian-arabic': 2 });
	});
});
