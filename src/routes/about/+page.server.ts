import type { PageServerLoad } from './$types';
import { getSocialProof } from '$lib/server/social-proof';
import { getPageMeta } from '$lib/utils/seo';

export const load: PageServerLoad = async () => {
	const { learners } = await getSocialProof();
	// Same page as the signed-out home page, so search engines are pointed there.
	const seo = { ...getPageMeta('about'), url: getPageMeta('home').url };
	return { learners, seo };
};
