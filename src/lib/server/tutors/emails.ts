/** Emails for the tutor directory's self-serve listing, in the branded layout (see sendBrandedEmail). */
import { env } from '$env/dynamic/private';
import { sendBrandedEmail, sendEmail } from '$lib/server/email';

export function sendConfirmApplication(to: string, firstName: string, token: string) {
	return sendBrandedEmail(to, {
		subject: 'Confirm your tutor profile on Parallel Arabic',
		heading: 'Confirm your email',
		paragraphs: [
			`Hi ${firstName}, thanks for applying to the Parallel Arabic tutor directory.`,
			'Confirm this is your email address and we will review your profile. The link works for 48 hours.',
			"If you didn't apply, ignore this email and nothing will be listed."
		],
		cta: { label: 'Confirm my email', path: `/tutors/confirm/${token}` }
	});
}

export function sendApplicationReceived(to: string, firstName: string) {
	return sendBrandedEmail(to, {
		subject: 'We have your tutor profile',
		heading: 'Thanks, your profile is in review',
		paragraphs: [
			`Hi ${firstName}, your email is confirmed and your profile is waiting for review.`,
			"We'll email you as soon as it's live in the directory, with a private link to edit it."
		],
		cta: { label: 'See the tutor directory', path: '/tutors' }
	});
}

export function sendProfileApproved(to: string, firstName: string, slug: string, editToken: string) {
	return sendBrandedEmail(to, {
		subject: 'Your tutor profile is live',
		heading: 'You are in the directory',
		paragraphs: [
			`Hi ${firstName}, your profile is now live on Parallel Arabic. Students can message you from it, and their messages come to this email address.`,
			`Your profile: https://parallel-arabic.com/tutors/${slug}`,
			'To change your profile later, use the button below. Keep this email: the link is private to you. You can always get a new one from parallel-arabic.com/tutors/edit.'
		],
		cta: { label: 'Edit my profile', path: `/tutors/edit/${editToken}` }
	});
}

export function sendEditApproved(to: string, firstName: string, slug: string) {
	return sendBrandedEmail(to, {
		subject: 'Your profile changes are live',
		heading: 'Changes approved',
		paragraphs: [`Hi ${firstName}, the changes to your tutor profile are now live.`],
		cta: { label: 'See my profile', path: `/tutors/${slug}` }
	});
}

export function sendNotApproved(to: string, firstName: string, kind: 'new' | 'edit', note: string) {
	return sendBrandedEmail(to, {
		subject: kind === 'new' ? 'About your tutor profile' : 'About your profile changes',
		heading: kind === 'new' ? "We couldn't list your profile yet" : "We couldn't approve these changes",
		paragraphs: [
			kind === 'new'
				? `Hi ${firstName}, thanks for applying. We couldn't add your profile to the directory as it is.`
				: `Hi ${firstName}, we couldn't approve the latest changes to your profile. Your profile stays as it was.`,
			...(note ? [`Our note: ${note}`] : []),
			'You are welcome to apply again with the changes.'
		],
		cta: kind === 'new' ? { label: 'Apply again', path: '/tutors/apply' } : { label: 'Get a new edit link', path: '/tutors/edit' }
	});
}

export function sendEditLink(to: string, firstName: string, editToken: string) {
	return sendBrandedEmail(to, {
		subject: 'Your link to edit your tutor profile',
		heading: 'Edit your profile',
		paragraphs: [
			`Hi ${firstName}, here is your private link to edit your Parallel Arabic tutor profile.`,
			'Any older edit link stops working. Changes are reviewed before they go live.'
		],
		cta: { label: 'Edit my profile', path: `/tutors/edit/${editToken}` }
	});
}

/** A heads-up that there's something to review, if TUTOR_REVIEW_EMAIL is set. */
export async function notifyReviewer(summary: string) {
	const to = env.TUTOR_REVIEW_EMAIL;
	if (!to) return;
	await sendEmail(to, `Tutor directory: ${summary}`, `${summary}\n\nReview it in the admin panel: https://parallel-arabic.com/admin-panel#tutor-applications`);
}
