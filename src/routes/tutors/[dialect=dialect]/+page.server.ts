import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDialectInfo, isSelectableDialect } from '$lib/constants/dialects';
import { DIALECT_TUTOR_PAGES } from '$lib/constants/tutors';
import { countByDialect, listApprovedTutors } from '$lib/server/tutors/store';
import { contactPrefill, withContactFlags } from '$lib/server/tutors/listing';
import { SITE, tutorListJsonLd } from '$lib/helpers/tutor-seo';

export const load: PageServerLoad = async ({ params, parent }) => {
	if (!isSelectableDialect(params.dialect)) throw error(404, 'Not found');
	const dialect = params.dialect;
	const copy = DIALECT_TUTOR_PAGES[dialect];
	const all = await listApprovedTutors();
	const listed = all.filter((t) => t.dialects.includes(dialect));
	const url = `${SITE}/tutors/${dialect}`;
	const { user } = await parent();

	return {
		dialect,
		dialectName: getDialectInfo(dialect)?.name ?? dialect,
		shortName: getDialectInfo(dialect)?.shortName ?? dialect,
		copy,
		tutors: await withContactFlags(listed),
		dialectCounts: countByDialect(all),
		total: all.length,
		prefill: contactPrefill(user),
		seo: {
			title: `${copy.title} | Parallel Arabic`,
			description: listed.length
				? `${copy.intro} Read how each tutor teaches, then message them directly.`
				: `${copy.intro} No tutors are listed for this dialect yet.`,
			url,
			// An empty page is thin content: keep it out of search until a tutor is listed.
			noindex: listed.length === 0
		},
		breadcrumbTrail: [
			{ name: 'Home', path: '/' },
			{ name: 'Tutors', path: '/tutors' },
			{ name: copy.heading, path: `/tutors/${dialect}` }
		],
		structuredData: tutorListJsonLd(url, copy.heading, listed)
	};
};
