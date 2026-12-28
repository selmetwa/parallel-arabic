import { normalizeArabicText } from '$lib/utils/arabic-normalization';

export interface KeyWord {
	arabic: string;
	transliteration: string;
	english: string;
}

/** Spelling-insensitive form of one word, without a leading و ("and"). */
function token(word: string) {
	const t = normalizeArabicText(word).replace(/\s/g, '');
	return t.length > 2 && t.startsWith('و') ? t.slice(1) : t;
}

function tokens(text: string) {
	return text.split(/\s+/).filter(Boolean).map(token);
}

/** Indexes of the words in `line` that belong to a key word (key words can be several words long). */
export function keyWordPositions(line: string, keyWords: KeyWord[]): Set<number> {
	const words = tokens(line);
	const hits = new Set<number>();
	for (const k of keyWords) {
		const key = tokens(k.arabic);
		for (let i = 0; i + key.length <= words.length; i++) {
			if (key.every((t, j) => words[i + j] === t)) key.forEach((_, j) => hits.add(i + j));
		}
	}
	return hits;
}

/** The first line a key word is sung in, or -1. */
export function firstLineWith(lines: string[], keyWord: KeyWord): number {
	return lines.findIndex((l) => keyWordPositions(l, [keyWord]).size > 0);
}
