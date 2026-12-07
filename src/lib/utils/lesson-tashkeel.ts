import { stripArabicDiacritics } from './arabic-normalization';

/** Plain Arabic (no tashkeel, single spaces) → the same text with tashkeel. */
export type TashkeelMap = Record<string, string>;

// A run of Arabic words, so Arabic quoted inside English prose is handled too.
const ARABIC_RUN = /[\u0600-\u06FF]+(?:[ \u00A0]+[\u0600-\u06FF]+)*/g;
// Punctuation kept outside the lookup key and put back around the result.
const EDGES = /^([\s\u060C\u061F]*)([\s\S]*?)([\s\u060C\u061F]*)$/;

export function tashkeelKey(text: string): string {
	return stripArabicDiacritics(text).replace(/\s+/g, ' ').trim();
}

function lookup(core: string, map: TashkeelMap): string | undefined {
	return map[tashkeelKey(core)];
}

const HAS_MARKS = /[\u064B-\u0652]/;

/**
 * Swap every Arabic run for its tashkeel form: the whole phrase if the map has
 * it, then `fallback` (e.g. generated tashkeel) if that vowels it, otherwise
 * word by word. Anything still missing is left as written.
 */
export function addTashkeel(text: string, map: TashkeelMap, fallback?: (phrase: string) => string): string {
	return text.replace(ARABIC_RUN, (run) => {
		const [, lead, core, trail] = run.match(EDGES)!;
		const whole = lookup(core, map);
		if (whole) return lead + whole + trail;
		if (fallback && core.length > 1) {
			const made = fallback(core);
			if (HAS_MARKS.test(made)) return lead + made + trail;
		}
		return run.replace(/[^\s]+/g, (word) => {
			const [, l, c, t] = word.match(EDGES)!;
			const hit = c ? lookup(c, map) : undefined;
			return hit ? l + hit + t : word;
		});
	});
}

/** What the lesson player shows for a string with the tashkeel toggle on or off. */
export function displayArabic(
	text: string,
	show: boolean,
	map: TashkeelMap,
	fallback?: (phrase: string) => string
): string {
	if (!text) return text;
	return show ? addTashkeel(text, map, fallback) : stripArabicDiacritics(text);
}
