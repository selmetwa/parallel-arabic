/**
 * Validates the tutor application and edit forms. Same shape as parseEnquiryForm and
 * parseWaitlistForm: `website` is a honeypot people never see, and bots that fill it get 'spam'.
 * The photo is handled separately (see photo.ts).
 */
import { isValidEmail } from '$lib/server/email';
import { isSelectableDialect } from '$lib/constants/dialects';
import {
	PROFILE_LIMITS as L,
	TUTOR_COUNTRIES,
	TUTOR_CURRENCIES,
	type TutorCurrency
} from '$lib/constants/tutors';
import type { Dialect } from '$lib/types';

export interface TutorProfileInput {
	name: string;
	firstName: string;
	country: string;
	dialects: Dialect[];
	headline: string;
	about: string[];
	credentials: string[];
	price: { amount: number; currency: TutorCurrency } | null;
	whatsapp: string | null;
}

export interface TutorApplicationInput extends TutorProfileInput {
	email: string;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string } | { ok: 'spam' };

const text = (value: FormDataEntryValue | null, max: number) =>
	typeof value === 'string' ? value.trim().slice(0, max) : '';

/** Digits only, with the country code; a leading 0 means the country code is missing. */
export function normalizeWhatsapp(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
	const trimmed = raw.trim();
	if (!trimmed) return { ok: true, value: null };
	const digits = trimmed.replace(/^00/, '').replace(/[\s()+.-]/g, '');
	if (!/^\d+$/.test(digits)) return { ok: false, error: 'WhatsApp number: use digits only.' };
	if (digits.startsWith('0')) {
		return { ok: false, error: 'WhatsApp number: include your country code, e.g. 20 for Egypt (201012345678).' };
	}
	if (digits.length < 8 || digits.length > 15) return { ok: false, error: 'WhatsApp number: that number looks too short or too long.' };
	return { ok: true, value: digits };
}

function parseProfile(form: FormData): Parsed<TutorProfileInput> {
	if (text(form.get('website'), 200)) return { ok: 'spam' };

	const name = text(form.get('name'), L.nameMax).replace(/\s+/g, ' ');
	if (name.length < 2) return { ok: false, error: 'Add your name.' };
	const firstName = text(form.get('firstName'), 60) || name.split(' ')[0];

	const country = text(form.get('country'), 60);
	if (!(TUTOR_COUNTRIES as readonly string[]).includes(country)) return { ok: false, error: 'Choose your country.' };

	const dialects = [...new Set(form.getAll('dialects').filter(isSelectableDialect))];
	if (!dialects.length) return { ok: false, error: 'Choose at least one dialect you teach.' };

	const headline = text(form.get('headline'), L.headlineMax + 50);
	if (headline.length < L.headlineMin || headline.length > L.headlineMax) {
		return { ok: false, error: `Headline: ${L.headlineMin} to ${L.headlineMax} characters.` };
	}

	const aboutRaw = text(form.get('about'), L.aboutMax + 200);
	if (aboutRaw.length < L.aboutMin) return { ok: false, error: `"How I teach": at least ${L.aboutMin} characters, so students know what to expect.` };
	if (aboutRaw.length > L.aboutMax) return { ok: false, error: `"How I teach": at most ${L.aboutMax} characters.` };
	const about = aboutRaw
		.split(/\n\s*\n/)
		.map((p) => p.replace(/\s+/g, ' ').trim())
		.filter(Boolean);

	const credentials = text(form.get('credentials'), (L.credentialMax + 2) * (L.credentialsMax + 4))
		.split('\n')
		.map((c) => c.replace(/^[\s•*-]+/, '').trim())
		.filter(Boolean);
	if (credentials.length > L.credentialsMax) return { ok: false, error: `Qualifications: at most ${L.credentialsMax} lines.` };
	if (credentials.some((c) => c.length > L.credentialMax)) {
		return { ok: false, error: `Qualifications: keep each line under ${L.credentialMax} characters.` };
	}

	const priceRaw = text(form.get('priceAmount'), 12).replace(',', '.');
	const currency = text(form.get('priceCurrency'), 3).toUpperCase();
	let price: TutorProfileInput['price'] = null;
	if (priceRaw) {
		const amount = Number(priceRaw);
		if (!Number.isFinite(amount) || amount <= 0 || amount > L.priceMax) {
			return { ok: false, error: `Price per lesson: a number between 1 and ${L.priceMax}.` };
		}
		if (!(TUTOR_CURRENCIES as readonly string[]).includes(currency)) return { ok: false, error: 'Price per lesson: choose a currency.' };
		price = { amount: Math.round(amount * 100) / 100, currency: currency as TutorCurrency };
	}

	const whatsapp = normalizeWhatsapp(text(form.get('whatsapp'), 30));
	if (!whatsapp.ok) return whatsapp;

	return { ok: true, value: { name, firstName, country, dialects, headline, about, credentials, price, whatsapp: whatsapp.value } };
}

/** A new application: the profile, the contact email, and consent to be listed. */
export function parseTutorApplication(form: FormData): Parsed<TutorApplicationInput> {
	const profile = parseProfile(form);
	if (profile.ok !== true) return profile;

	const email = text(form.get('email'), 255).toLowerCase();
	if (!isValidEmail(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { ok: false, error: 'Enter a valid email address. Students will message you there.' };
	}
	if (form.get('consent') !== 'on') {
		return { ok: false, error: 'Tick the box to agree to your profile being shown publicly.' };
	}
	return { ok: true, value: { ...profile.value, email } };
}

/** An edit to an existing profile. The email can't change here; it's the tutor's login. */
export function parseTutorEdit(form: FormData): Parsed<TutorProfileInput> {
	return parseProfile(form);
}
