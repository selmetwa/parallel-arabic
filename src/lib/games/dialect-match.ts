import { GAME_DIALECTS, DIALECT_OPTIONS, type GameDialect } from './themes';
import { shuffle } from './shuffle';
import type { Short } from '$lib/data/shorts/types';
import { normalizeArabicTextLight, stripArabicDiacritics } from '$lib/utils/arabic-normalization';

export const QUESTIONS_PER_ROUND = 10;

/** How many forms a "find" question shows. */
export const FIND_OPTIONS = 4;

export interface DialectForm {
	arabic: string;
	transliteration: string;
	/** A native recording, when there is one. */
	audioUrl?: string;
}

export interface DialectItem {
	id: string;
	english: string;
	forms: Record<GameDialect, DialectForm>;
	/** The "say it in 7 dialects" video, for the hand-written sets that have one. */
	short?: Short;
}

export type DialectQuestion =
	/** See one dialect's form: which dialect is it? */
	| { kind: 'which'; item: DialectItem; dialect: GameDialect }
	/** Hear one dialect's recording: which dialect is it? */
	| { kind: 'listen'; item: DialectItem; dialect: GameDialect }
	/** Given the meaning and a dialect, pick that dialect's form. */
	| { kind: 'find'; item: DialectItem; dialect: GameDialect; options: GameDialect[] };

export function dialectLabel(dialect: GameDialect): string {
	return DIALECT_OPTIONS.find((o) => o.value === dialect)!.label;
}

const key = (arabic: string) =>
	normalizeArabicTextLight(stripArabicDiacritics(arabic)).replace(/[؟?]/g, '').trim();

/** True when no other dialect writes this item the same way. */
export function isDistinct(item: DialectItem, dialect: GameDialect): boolean {
	const mine = key(item.forms[dialect].arabic);
	return GAME_DIALECTS.every((d) => d === dialect || key(item.forms[d].arabic) !== mine);
}

export function allDistinct(item: DialectItem): boolean {
	return new Set(GAME_DIALECTS.map((d) => key(item.forms[d].arabic))).size === GAME_DIALECTS.length;
}

/**
 * The target dialect plus others whose forms are all written differently, so
 * exactly one option is right. Neighbouring dialects often share a word, so
 * this picks a few rather than requiring every dialect to differ.
 */
export function findOptions(
	item: DialectItem,
	target: GameDialect,
	random: () => number = Math.random
): GameDialect[] | null {
	const seen = new Set([key(item.forms[target].arabic)]);
	const picked: GameDialect[] = [target];
	for (const d of shuffle(GAME_DIALECTS, random)) {
		if (picked.length === FIND_OPTIONS) break;
		const k = key(item.forms[d].arabic);
		if (seen.has(k)) continue;
		seen.add(k);
		picked.push(d);
	}
	return picked.length === FIND_OPTIONS ? shuffle(picked, random) : null;
}

/**
 * A round of mixed questions. Each item is used once, and a question is only
 * asked where its answer is unambiguous: a "which dialect" form must be
 * written differently everywhere else, and "find" needs four different forms.
 */
export function buildRound(
	items: DialectItem[],
	random: () => number = Math.random
): DialectQuestion[] {
	const out: DialectQuestion[] = [];
	const kinds: DialectQuestion['kind'][] = ['which', 'listen', 'find'];
	let k = 0;

	for (const item of shuffle(items, random)) {
		if (out.length >= QUESTIONS_PER_ROUND) break;
		// Try this question's kind first, then the others, so every item gets used.
		for (let t = 0; t < kinds.length; t++) {
			const kind = kinds[(k + t) % kinds.length];
			const dialects = shuffle(GAME_DIALECTS, random);
			if (kind === 'find') {
				const options = findOptions(item, dialects[0], random);
				if (!options) continue;
				out.push({ kind, item, dialect: dialects[0], options });
			} else {
				const dialect = dialects.find(
					(d) => isDistinct(item, d) && (kind === 'which' || item.forms[d].audioUrl)
				);
				if (!dialect) continue;
				out.push({ kind, item, dialect });
			}
			k++;
			break;
		}
	}
	return out;
}
