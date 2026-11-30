import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { puzzleFor } from '$lib/server/games/daily-root';
import { isGameDialect } from '$lib/games/themes';
import { shortForRoot } from '$lib/data/shorts';

/** Today's puzzle (UTC), in the asked-for dialect. Free for everyone: no free-round counting. */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	const dialect = url.searchParams.get('dialect');
	const puzzle = puzzleFor(undefined, isGameDialect(dialect) ? dialect : 'fusha');
	// The root's video (Fusha words), shown once today's game is done.
	return json({ puzzle, short: shortForRoot(puzzle.root) });
};
