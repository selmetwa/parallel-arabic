import { beforeEach, describe, expect, it, vi } from 'vitest';

const env: { TUTOR_CONTACTS?: string } = {};
const rows = vi.fn();

vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/supabaseClient', () => ({
	supabase: { from: () => ({ select: () => ({ in: () => rows() }) }) }
}));

const { parseTutorContacts, tutorContacts } = await import('./contacts');

describe('parseTutorContacts', () => {
	it('reads the email and keeps only the digits of the WhatsApp number', () => {
		expect(parseTutorContacts('{"maryam":{"email":"m@x.com","whatsapp":"+20 106-194"}}')).toEqual({
			maryam: { email: 'm@x.com', whatsapp: '20106194' }
		});
	});
	it('returns nothing for a missing or broken value', () => {
		expect(parseTutorContacts(undefined)).toEqual({});
		expect(parseTutorContacts('{oops')).toEqual({});
	});
});

describe('tutorContacts', () => {
	beforeEach(() => {
		delete env.TUTOR_CONTACTS;
		rows.mockReset();
	});

	it('reads the tutor_contact table', async () => {
		rows.mockResolvedValue({ data: [{ slug: 'maryam', email: 'm@x.com', whatsapp: '201000000000' }], error: null });
		expect(await tutorContacts(['maryam'])).toEqual({ maryam: { email: 'm@x.com', whatsapp: '201000000000' } });
	});

	it('uses TUTOR_CONTACTS instead of the table when set, for local testing', async () => {
		env.TUTOR_CONTACTS = '{"maryam":{"email":"me@x.com"}}';
		expect(await tutorContacts(['maryam'])).toEqual({ maryam: { email: 'me@x.com', whatsapp: undefined } });
		expect(rows).not.toHaveBeenCalled();
	});

	it('overrides only the tutors TUTOR_CONTACTS names, reading the rest from the table', async () => {
		env.TUTOR_CONTACTS = '{"maryam":{"email":"me@x.com"}}';
		rows.mockResolvedValue({ data: [{ slug: 'sara', email: 's@x.com', whatsapp: null }], error: null });
		expect(await tutorContacts(['maryam', 'sara'])).toEqual({
			maryam: { email: 'me@x.com', whatsapp: undefined },
			sara: { email: 's@x.com', whatsapp: undefined }
		});
	});

	it('returns nothing when the lookup fails', async () => {
		rows.mockResolvedValue({ data: null, error: { message: 'down' } });
		expect(await tutorContacts(['maryam'])).toEqual({});
	});
});
