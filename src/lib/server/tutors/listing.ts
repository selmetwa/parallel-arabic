/** What the /tutors pages send to the browser for each tutor: the profile, and which ways of reaching them work. */
import type { ListedTutor, Tutor } from '$lib/constants/tutors';
import { tutorContacts } from './contacts';

export async function withContactFlags(tutors: Tutor[]): Promise<ListedTutor[]> {
	const contacts = await tutorContacts(tutors.map((t) => t.slug));
	// Only whether each way works; the details stay on the server.
	return tutors.map((t) => ({
		...t,
		canMessage: !!contacts[t.slug]?.email,
		hasWhatsapp: !!contacts[t.slug]?.whatsapp
	}));
}

/** The contact form starts filled in for a logged-in learner. */
export function contactPrefill(user: { name?: string | null; email?: string | null } | null | undefined) {
	return { name: user?.name ?? '', email: user?.email ?? '' };
}
