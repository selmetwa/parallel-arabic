import type { Dialect } from '$lib/types';

/**
 * Shared shapes and copy for /tutors. Tutor profiles live in the tutor_profile table
 * (see src/lib/server/tutors/store.ts); their email and WhatsApp number in the private
 * tutor_contact table, which never reaches a page.
 */
export interface Tutor {
	/** URL-safe id: the profile is /tutors/<slug>, and the key in tutor_contact. Never a dialect key. */
	slug: string;
	name: string;
	/** First name, for "Contact Maryam". */
	firstName: string;
	from: string;
	dialects: Dialect[];
	/** One line under their name, and the start of the profile's search title. */
	headline: string;
	/** How they teach, one paragraph each. The directory card shows the first. */
	about: string[];
	credentials: string[];
	/** Public URL of their photo, if they added one. */
	photoUrl?: string;
	/** Their per-lesson price, if they gave one. */
	price?: { amount: number; currency: TutorCurrency };
	/** For the profile's structured data, set when the profile is approved. */
	jobTitle?: string;
	alumniOf?: string;
	worksFor?: string;
}

/** A tutor as sent to the page: which ways of reaching them work, never the details. */
export type ListedTutor = Tutor & { canMessage: boolean; hasWhatsapp: boolean };

/** What the dialect landing and grammar pages need to link to a tutor. */
export type TutorLink = Pick<Tutor, 'slug' | 'name' | 'headline'>;

/** Length limits for a message sent from the contact form. */
export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 2000;

export const TUTOR_CURRENCIES = ['USD', 'EUR', 'GBP', 'EGP'] as const;
export type TutorCurrency = (typeof TUTOR_CURRENCIES)[number];

/** "$15 / lesson". */
export function formatLessonPrice(price: { amount: number; currency: TutorCurrency }): string {
	const amount = new Intl.NumberFormat('en', {
		style: 'currency',
		currency: price.currency,
		maximumFractionDigits: Number.isInteger(price.amount) ? 0 : 2
	}).format(price.amount);
	return `${amount} / lesson`;
}

/** Limits for the application form, shared by the form and the server check. */
export const PROFILE_LIMITS = {
	nameMax: 120,
	headlineMin: 10,
	headlineMax: 120,
	aboutMin: 100,
	aboutMax: 1200,
	credentialsMax: 8,
	credentialMax: 200,
	priceMax: 1000,
	photoMaxBytes: 2 * 1024 * 1024
} as const;

/** What the application/edit form shows in its fields (text, as typed). */
export interface ProfileFormValues {
	name: string;
	country: string;
	dialects: string[];
	headline: string;
	about: string;
	credentials: string;
	priceAmount: string;
	priceCurrency: string;
	whatsapp: string;
	photoUrl?: string;
}

export const EMPTY_PROFILE: ProfileFormValues = {
	name: '',
	country: '',
	dialects: [],
	headline: '',
	about: '',
	credentials: '',
	priceAmount: '',
	priceCurrency: 'USD',
	whatsapp: ''
};

/** Where tutors can say they're from. */
export const TUTOR_COUNTRIES = [
	'Egypt', 'Lebanon', 'Syria', 'Jordan', 'Palestine', 'Iraq', 'Saudi Arabia', 'United Arab Emirates',
	'Kuwait', 'Qatar', 'Bahrain', 'Oman', 'Yemen', 'Morocco', 'Algeria', 'Tunisia', 'Libya', 'Sudan',
	'Mauritania', 'Other'
] as const;

/** The copy for each /tutors/<dialect> page. */
export const DIALECT_TUTOR_PAGES: Record<Dialect, { title: string; heading: string; intro: string }> = {
	fusha: {
		title: 'Fusha Tutors Online: Modern Standard Arabic Teachers',
		heading: 'Fusha (Modern Standard Arabic) tutors',
		intro:
			'Modern Standard Arabic is the Arabic of books, news and formal speech, and the written language shared across the Arab world. A tutor helps most with what is hardest alone: grammar, reading with the right vowels, and speaking it accurately.'
	},
	'egyptian-arabic': {
		title: 'Egyptian Arabic Tutors Online: Learn with a Teacher from Egypt',
		heading: 'Egyptian Arabic tutors',
		intro:
			'Egyptian Arabic is the most widely understood dialect, thanks to Egyptian film, TV and music. A tutor from Egypt teaches you everyday speech, pronunciation and expressions the way people really use them.'
	},
	levantine: {
		title: 'Levantine Arabic Tutors Online',
		heading: 'Levantine Arabic tutors',
		intro:
			'Levantine Arabic is spoken in Lebanon, Syria, Jordan and Palestine. A tutor helps you with the sounds and everyday phrases that textbooks written in Fusha leave out.'
	},
	darija: {
		title: 'Moroccan Darija Tutors Online',
		heading: 'Moroccan Darija tutors',
		intro:
			'Darija mixes Arabic with Amazigh, French and Spanish words, and is spoken fast. It is hard to pick up from books, which is where a tutor from Morocco helps most.'
	},
	iraqi: {
		title: 'Iraqi Arabic Tutors Online',
		heading: 'Iraqi Arabic tutors',
		intro:
			'Iraqi Arabic has its own sounds and vocabulary, and few courses teach it. A tutor gives you the conversation practice you will not find elsewhere.'
	},
	khaleeji: {
		title: 'Gulf Arabic (Khaleeji) Tutors Online',
		heading: 'Gulf Arabic (Khaleeji) tutors',
		intro:
			'Khaleeji is spoken across the UAE, Kuwait, Qatar, Bahrain and Oman. A tutor helps you speak it for work and daily life in the Gulf.'
	},
	saudi: {
		title: 'Saudi Arabic Tutors Online',
		heading: 'Saudi Arabic tutors',
		intro:
			'Saudi Arabic, including the Hijazi spoken in Jeddah and Mecca, is what you hear day to day in the Kingdom. A tutor helps you move from textbook Arabic to how people talk.'
	}
};

/** On /tutors, and the FAQPage markup there. Only facts about how the directory works. */
export const TUTOR_DIRECTORY_FAQS = [
	{
		question: 'How do I book a lesson with a tutor?',
		answer:
			"Open the tutor's profile and send them a message with your level, what you want to learn and when you are free, or message them on WhatsApp. The tutor replies to you directly to arrange your first lesson."
	},
	{
		question: 'How much do lessons cost?',
		answer:
			'Each tutor sets their own price. You agree the price, lesson length and schedule with the tutor directly. Parallel Arabic does not take bookings or payments.'
	},
	{
		question: 'Should I learn Fusha or a dialect?',
		answer:
			'Learn Fusha (Modern Standard Arabic) to read, follow the news and understand formal Arabic. Learn a dialect such as Egyptian Arabic to talk with people day to day. Many learners study both, and a tutor can help you decide based on your goals.'
	},
	{
		question: 'How do I know a tutor is qualified?',
		answer:
			"Each profile lists the tutor's qualifications and teaching experience, and explains how they teach, so you can choose someone who fits how you learn."
	},
	{
		question: 'Can I practise between lessons?',
		answer:
			'Yes. Parallel Arabic has lessons, spaced-repetition review and a conversation tutor in each dialect. With a subscription, Tutor Notes turns the notes from your lesson into practice.'
	},
	{
		question: 'I teach Arabic. How do I get listed?',
		answer:
			'Apply from the Get listed page: tell us how you teach, your qualifications and your dialects. We review every profile before it goes live.'
	}
];
