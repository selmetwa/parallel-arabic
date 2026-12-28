import type { PageServerLoad } from './$types';
import { getFeature } from '$lib/constants/features';

const feature = getFeature('tutor-notes')!;

/** The Tutor Notes landing page. Its copy, SEO and FAQs live with the other features. */
export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	return {
		feature,
		signedIn: !!user,
		// faqs → FAQPage markup (layout); featureName → breadcrumb leaf.
		faqs: feature.faqs,
		featureName: feature.name
	};
};
