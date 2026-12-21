/**
 * A signed-out player's street, kept in this browser: story progress and
 * what each neighbor remembers. Signing up starts the account fresh; the
 * neighbors remember properly from then on.
 */
import { emptyWorld, parseWorld, type WorldState } from './chapters';
import { parseMemories, type Memories } from './memory';

const KEY = 'pa-neighborhood';

function storage(): Storage | null {
	try {
		return localStorage;
	} catch {
		return null;
	}
}

export function readLocal(): { world: WorldState; memories: Memories } {
	try {
		const raw = JSON.parse(storage()?.getItem(KEY) ?? 'null');
		return { world: parseWorld(raw?.world), memories: parseMemories(raw?.memories) };
	} catch {
		return { world: emptyWorld(), memories: {} };
	}
}

export function writeLocal(world: WorldState, memories: Memories) {
	try {
		storage()?.setItem(KEY, JSON.stringify({ world, memories }));
	} catch {
		// Storage full or blocked: this visit still works, the next one forgets.
	}
}
