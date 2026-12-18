/** Validates the "Contact <tutor>" form on /tutors. `website` is a honeypot people never see. */
import { isValidEmail } from '$lib/server/email';
import { MESSAGE_MAX, MESSAGE_MIN } from '$lib/constants/tutors';

export interface TutorEnquiry {
	slug: string;
	name: string;
	email: string;
	message: string;
}

export type ParsedEnquiry = { ok: true; enquiry: TutorEnquiry } | { ok: false; error: string } | { ok: 'spam' };

const text = (value: FormDataEntryValue | null, max: number) =>
	typeof value === 'string' ? value.trim().slice(0, max) : '';

export function parseEnquiryForm(form: FormData): ParsedEnquiry {
	if (text(form.get('website'), 200)) return { ok: 'spam' };

	const slug = text(form.get('tutor'), 60);
	const name = text(form.get('name'), 120);
	const email = text(form.get('email'), 255).toLowerCase();
	const message = text(form.get('message'), MESSAGE_MAX);

	if (!slug) return { ok: false, error: 'Something went wrong. Reload the page and try again.' };
	if (!name) return { ok: false, error: 'Add your name.' };
	if (!isValidEmail(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { ok: false, error: 'Enter a valid email address, so the tutor can reply.' };
	}
	if (message.length < MESSAGE_MIN) {
		return { ok: false, error: 'Tell the tutor a little more: your level and what you want to learn.' };
	}
	return { ok: true, enquiry: { slug, name, email, message } };
}
