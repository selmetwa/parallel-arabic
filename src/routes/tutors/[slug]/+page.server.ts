import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDialectInfo } from '$lib/constants/dialects';
import { findApprovedTutor } from '$lib/server/tutors/store';
import { contactPrefill, withContactFlags } from '$lib/server/tutors/listing';
import { tutorProfileJsonLd, tutorUrl } from '$lib/helpers/tutor-seo';

export const load: PageServerLoad = async ({ params, parent }) => {
	const found = await findApprovedTutor(params.slug);
	if (!found) throw error(404, 'Tutor not found');
	const [tutor] = await withContactFlags([found]);
	const { user } = await parent();
	const dialectNames = found.dialects.map((d) => getDialectInfo(d)?.shortName ?? d).join(' & ');

	return {
		tutor,
		prefill: contactPrefill(user),
		seo: {
			title: `${found.name}: ${dialectNames} Arabic Tutor${found.alumniOf ? ` (${found.alumniOf.replace(/ University$/, '')})` : ''} | Parallel Arabic`,
			description: `${found.headline}. ${found.about[0].split('. ').slice(0, 2).join('. ')}. Message ${found.firstName} to book lessons.`,
			url: tutorUrl(found.slug),
			type: 'profile'
		},
		breadcrumbTrail: [
			{ name: 'Home', path: '/' },
			{ name: 'Tutors', path: '/tutors' },
			{ name: found.name, path: `/tutors/${found.slug}` }
		],
		structuredData: tutorProfileJsonLd(found)
	};
};
