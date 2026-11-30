import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { shortsFeed } from '$lib/data/shorts';

/** Free users can watch this many clips, as on /videos-new (both count user.total_shorts_viewed). */
const FREE_SHORTS_LIMIT = 5;

export const load: PageServerLoad = async ({ parent }) => {
	const { session, user, isSubscribed, targetDialect } = await parent();
	if (!session || !user) redirect(303, '/login?redirect=/watch');

	const dialect = targetDialect || 'egyptian-arabic';
	const watched = user.total_shorts_viewed || 0;
	return {
		shorts: shortsFeed(dialect, new Date().toISOString().slice(0, 10)),
		isSubscribed,
		freeLimit: FREE_SHORTS_LIMIT,
		remainingFreeViews: isSubscribed ? null : Math.max(0, FREE_SHORTS_LIMIT - watched)
	};
};
