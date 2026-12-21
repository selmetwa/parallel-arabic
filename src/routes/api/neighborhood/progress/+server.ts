/**
 * Moves a signed-in player through the story: start a chapter, skip ahead,
 * finish a scripted scene, go to the next step. Finishing a chapter marks its
 * units done in the course and puts its phrases in the review queue.
 * Signed out, the page runs the same steps (chapters.ts) and keeps them itself.
 */
import { neighborhoodAllowed } from '$lib/server/neighborhood/access';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { applyAction, getChapter, parseWorld, type StoryAction } from '$lib/neighborhood/chapters';
import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
import { completeChapter, loadNeighborhood, saveWorld } from '$lib/server/neighborhood/store';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!(await neighborhoodAllowed(locals))) return json({ message: 'Not found' }, { status: 404 });
	// @ts-expect-error - safeGetSession exists on locals at runtime
	const { user } = await locals.safeGetSession();
	if (!user?.id) return error(401, { message: 'Sign in to save your progress.' });

	const body = await request.json().catch(() => null);
	const action = body?.action;
	const dialect = NEIGHBORHOOD_DIALECT;
	const stored = await loadNeighborhood(user.id, dialect);
	// Until the tables exist, the page holds the world and sends it.
	const before = stored.persisted ? stored.world : parseWorld(body?.world);
	const actions: StoryAction[] = ['start', 'skip', 'beat-done', 'advance', 'gender'];
	const value = action === 'gender' ? body.gender : body.chapterId;
	if (!actions.includes(action) || typeof value !== 'string') return error(400, { message: 'Unknown action' });
	const { world, finished } = applyAction(before, action, value);

	if (world !== before && stored.persisted) await saveWorld(user.id, dialect, world);
	const chapter = getChapter(finished);
	if (chapter) await completeChapter(user.id, dialect, chapter);

	return json({ world, finished });
};
