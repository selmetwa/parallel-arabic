import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { findApprovedTutor } from '$lib/server/tutors/store';
import { tutorContact } from '$lib/server/tutors/contacts';

/**
 * The WhatsApp button on /tutors links here rather than to wa.me, so the
 * tutor's number is never in the page for scrapers to collect.
 */
export const GET: RequestHandler = async ({ params }) => {
	const tutor = await findApprovedTutor(params.slug);
	const number = tutor ? (await tutorContact(tutor.slug)).whatsapp : undefined;
	if (!tutor || !number) throw error(404, 'Not found');

	const text = `Hi ${tutor.firstName}, I found you on Parallel Arabic and I'd like to take Arabic lessons with you.`;
	return new Response(null, {
		status: 302,
		headers: {
			Location: `https://wa.me/${number}?text=${encodeURIComponent(text)}`,
			'Cache-Control': 'no-store',
			'X-Robots-Tag': 'noindex, nofollow'
		}
	});
};
