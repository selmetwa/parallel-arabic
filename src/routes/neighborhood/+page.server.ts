import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { neighborhoodAllowed } from '$lib/server/neighborhood/access';
import { emptyWorld } from '$lib/neighborhood/chapters';
import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
import { loadNeighborhood, recordVisit } from '$lib/server/neighborhood/store';

export const load: PageServerLoad = async ({ locals }) => {
	if (!(await neighborhoodAllowed(locals))) throw redirect(302, '/');
	const userId: string | undefined = (locals as { user?: { id?: string } }).user?.id;
	if (!userId) return { world: emptyWorld(), persisted: false, visits: 0 };

	const stored = await loadNeighborhood(userId, NEIGHBORHOOD_DIALECT);
	if (stored.persisted) recordVisit(userId, NEIGHBORHOOD_DIALECT, stored.visits).catch(() => {});
	return { world: stored.world, persisted: stored.persisted, visits: stored.visits + 1 };
};
