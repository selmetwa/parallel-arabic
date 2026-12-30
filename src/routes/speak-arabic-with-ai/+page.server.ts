import { error } from '@sveltejs/kit';
import { guidedEnabledFor } from '$lib/constants/feature-flags';
import { SPEAK_WITH_AI_FAQS } from '$lib/constants/speak-with-ai-faqs';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	if (!guidedEnabledFor(user?.email)) error(404, 'Not found');
	return { faqs: SPEAK_WITH_AI_FAQS };
};
