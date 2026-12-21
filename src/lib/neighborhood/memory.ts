/**
 * What each neighbor remembers about the player: a few short facts in English,
 * newest first. They go into that neighbor's prompt, so the grocer can ask how
 * the cheese was.
 */
import { CHARACTER_IDS, type CharacterId } from './cast';

/** Facts kept per neighbor. Older ones fall off. */
export const MAX_FACTS = 12;
/** Street news kept (finished chapters), newest first. */
export const MAX_EVENTS = 20;
const MAX_FACT_LENGTH = 160;

export type Memories = Partial<Record<CharacterId, string[]>>;

const key = (fact: string) => fact.trim().toLowerCase().replace(/[.!]+$/, '');

/** New facts first, then the old ones, with repeats and blanks dropped, capped. */
export function mergeFacts(old: string[], fresh: string[], cap = MAX_FACTS): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const raw of [...fresh, ...old]) {
		if (typeof raw !== 'string') continue;
		const fact = raw.trim().slice(0, MAX_FACT_LENGTH);
		if (!fact || seen.has(key(fact))) continue;
		seen.add(key(fact));
		out.push(fact);
		if (out.length === cap) break;
	}
	return out;
}

export function pushEvent(events: string[], event: string): string[] {
	return [event, ...events.filter((e) => e !== event)].slice(0, MAX_EVENTS);
}

/** Stored memories, made safe. */
export function parseMemories(raw: unknown): Memories {
	const out: Memories = {};
	if (!raw || typeof raw !== 'object') return out;
	for (const id of CHARACTER_IDS) {
		const list = (raw as Record<string, unknown>)[id];
		if (Array.isArray(list)) out[id] = mergeFacts([], list as string[]);
	}
	return out;
}
