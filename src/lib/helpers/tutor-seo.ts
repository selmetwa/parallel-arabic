/**
 * Structured data for /tutors, /tutors/<dialect> and /tutors/<slug>. Only facts
 * from the tutor's own profile go in: no ratings or reviews (there are none).
 */
import { getDialectInfo } from '$lib/constants/dialects';
import type { Tutor } from '$lib/constants/tutors';

export const SITE = 'https://www.parallel-arabic.com';

export const tutorUrl = (slug: string) => `${SITE}/tutors/${slug}`;

export function tutorPerson(tutor: Tutor) {
	return {
		'@type': 'Person',
		'@id': `${tutorUrl(tutor.slug)}#person`,
		name: tutor.name,
		url: tutorUrl(tutor.slug),
		...(tutor.jobTitle ? { jobTitle: tutor.jobTitle } : {}),
		description: tutor.headline,
		...(tutor.photoUrl ? { image: tutor.photoUrl } : {}),
		knowsAbout: tutor.dialects.map((d) => getDialectInfo(d)?.name ?? d),
		...(tutor.alumniOf ? { alumniOf: { '@type': 'CollegeOrUniversity', name: tutor.alumniOf } } : {}),
		...(tutor.worksFor ? { worksFor: { '@type': 'EducationalOrganization', name: tutor.worksFor } } : {})
	};
}

/** A profile page: the tutor is its main entity. */
export function tutorProfileJsonLd(tutor: Tutor) {
	return {
		'@context': 'https://schema.org',
		'@type': 'ProfilePage',
		url: tutorUrl(tutor.slug),
		name: `${tutor.name}, Arabic tutor`,
		mainEntity: tutorPerson(tutor)
	};
}

/** A directory page: the tutors listed, plus its FAQ when it has one. */
export function tutorListJsonLd(
	pageUrl: string,
	name: string,
	tutors: Tutor[],
	faqs: { question: string; answer: string }[] = []
) {
	const list = {
		'@type': 'ItemList',
		'@id': `${pageUrl}#tutors`,
		name,
		numberOfItems: tutors.length,
		itemListElement: tutors.map((t, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			url: tutorUrl(t.slug),
			name: t.name
		}))
	};
	const faq = faqs.length
		? [
				{
					'@type': 'FAQPage',
					'@id': `${pageUrl}#faq`,
					mainEntity: faqs.map((f) => ({
						'@type': 'Question',
						name: f.question,
						acceptedAnswer: { '@type': 'Answer', text: f.answer }
					}))
				}
			]
		: [];
	return { '@context': 'https://schema.org', '@graph': [list, ...faq] };
}
