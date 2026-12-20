import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isSelectableDialect } from '$lib/constants/dialects';
import { TUTOR_DIRECTORY_FAQS } from '$lib/constants/tutors';
import { countByDialect, findApprovedTutor, listApprovedTutors } from '$lib/server/tutors/store';
import { tutorContact } from '$lib/server/tutors/contacts';
import { contactPrefill, withContactFlags } from '$lib/server/tutors/listing';
import { parseEnquiryForm } from '$lib/server/tutors/contact-form';
import { sendTutorEnquiryEmail } from '$lib/server/email';
import { consumeRateLimit } from '$lib/server/redis';
import { SITE, tutorListJsonLd } from '$lib/helpers/tutor-seo';

export const load: PageServerLoad = async ({ url, parent }) => {
	// The filter used to be ?dialect=; each dialect now has its own page.
	const legacy = url.searchParams.get('dialect');
	if (isSelectableDialect(legacy)) throw redirect(301, `/tutors/${legacy}`);

	const [{ user }, all] = await Promise.all([parent(), listApprovedTutors()]);
	return {
		tutors: await withContactFlags(all),
		dialectCounts: countByDialect(all),
		total: all.length,
		prefill: contactPrefill(user),
		faqs: TUTOR_DIRECTORY_FAQS,
		structuredData: tutorListJsonLd(`${SITE}/tutors`, 'Online Arabic tutors', all, TUTOR_DIRECTORY_FAQS)
	};
};

export const actions: Actions = {
	// Posted from the contact form on every /tutors page.
	contact: async ({ request, getClientAddress }) => {
		const form = await request.formData();
		const tutorSlug = typeof form.get('tutor') === 'string' ? (form.get('tutor') as string) : '';
		const parsed = parseEnquiryForm(form);
		// Bots that fill the hidden field get the same answer as everyone else.
		if (parsed.ok === 'spam') return { sent: tutorSlug, replyTo: 'your email' };
		if (!parsed.ok) return fail(400, { tutor: tutorSlug, error: parsed.error });

		const { enquiry } = parsed;
		const tutor = await findApprovedTutor(enquiry.slug);
		const to = tutor ? (await tutorContact(tutor.slug)).email : undefined;
		if (!tutor || !to) {
			return fail(404, { tutor: tutorSlug, error: "This tutor can't take messages here right now." });
		}

		const [byIp, byEmail] = await Promise.all([
			consumeRateLimit(`tutor-enquiry:ip:${getClientAddress()}`, 5, 60 * 60),
			consumeRateLimit(`tutor-enquiry:${tutor.slug}:${enquiry.email}`, 3, 24 * 60 * 60)
		]);
		if (!byIp.allowed || !byEmail.allowed) {
			return fail(429, { tutor: tutorSlug, error: "You've sent a few messages already. Try again later." });
		}

		try {
			await sendTutorEnquiryEmail(to, {
				tutorFirstName: tutor.firstName,
				name: enquiry.name,
				email: enquiry.email,
				message: enquiry.message
			});
		} catch (e) {
			console.error('[tutors] enquiry email failed:', e);
			return fail(500, { tutor: tutorSlug, error: "Your message didn't send. Try again in a moment." });
		}
		return { sent: tutor.slug, replyTo: enquiry.email };
	}
};
