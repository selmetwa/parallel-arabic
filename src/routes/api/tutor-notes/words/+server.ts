import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { noteWordSet } from '$lib/server/tutor-notes/words';

/** The words of one note (`?notes=<id>`) or of all of them in a dialect (`?notes=all&dialect=…`), for the games. */
export const GET: RequestHandler = async ({ url, locals, setHeaders }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const set = await noteWordSet(auth.userId, url.searchParams.get('notes') ?? '', url.searchParams.get('dialect'));
	if (!set) return json({ error: 'Not found' }, { status: 404 });
	setHeaders({ 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' });
	return json(set);
};
