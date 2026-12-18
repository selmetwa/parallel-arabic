import type { Dialect } from '$lib/types';
import { isDialect } from '$lib/constants/dialects';

/**
 * Tutors listed on /tutors. Only what the tutor agreed to publish goes here: the
 * repo is public, so their email and WhatsApp number live in the private
 * tutor_contact table (see src/lib/server/tutors/contacts.ts) and never reach the page.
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
	/** For the profile's structured data: only facts from the credentials above. */
	jobTitle: string;
	alumniOf?: string;
	worksFor?: string;
}

/** A tutor as sent to the page: which ways of reaching them work, never the details. */
export type ListedTutor = Tutor & { canMessage: boolean; hasWhatsapp: boolean };

export const TUTORS: Tutor[] = [
	{
		slug: 'maryam',
		name: 'Maryam Muhammad Mustafa',
		firstName: 'Maryam',
		from: 'Egypt',
		dialects: ['fusha', 'egyptian-arabic'],
		headline: 'Fusha and Egyptian Arabic teacher, Al-Azhar University graduate',
		about: [
			"I use a simple, structured, and interactive teaching method. I start by assessing each student's Arabic level and learning goals. Then, I teach step by step, starting with Arabic letters and pronunciation for beginners, followed by vocabulary, grammar, reading, writing, speaking, and sentence formation.",
			'I use practical examples, visual materials, repetition, and interactive activities to help students understand and use Modern Standard Arabic confidently. Lessons are adapted to each student’s level and learning needs.'
		],
		credentials: [
			"Bachelor's Degree in Arabic Language, Faculty of Islamic and Arabic Studies, Al-Azhar University",
			'General Educational Diploma',
			'Currently enrolled in the International Program for Preparing Teachers of Arabic for Non-Native Speakers at Al-Azhar',
			'Arabic language teacher at the Al-Azhar Institute for Teaching Arabic to Non-Native Speakers'
		],
		jobTitle: 'Arabic language teacher',
		alumniOf: 'Al-Azhar University',
		worksFor: 'Al-Azhar Institute for Teaching Arabic to Non-Native Speakers'
	}
];

// A dialect key as a tutor slug would make /tutors/<slug> ambiguous.
for (const t of TUTORS) {
	if (isDialect(t.slug)) throw new Error(`Tutor slug "${t.slug}" clashes with a dialect page`);
}

/** Length limits for a message sent from the contact form. */
export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 2000;

export function findTutor(slug: string): Tutor | undefined {
	return TUTORS.find((t) => t.slug === slug);
}

export function tutorsForDialect(dialect: Dialect | null): Tutor[] {
	return dialect ? TUTORS.filter((t) => t.dialects.includes(dialect)) : TUTORS;
}

/** How many tutors teach each dialect, for the filter chips. */
export function tutorCountsByDialect(): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const t of TUTORS) for (const d of t.dialects) counts[d] = (counts[d] ?? 0) + 1;
	return counts;
}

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
		answer: 'Join from the For Tutors page and we will be in touch about adding your profile.'
	}
];
