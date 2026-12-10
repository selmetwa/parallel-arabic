/**
 * How far a session chat reply strays from the class material: the share of its
 * Arabic words that are neither session words nor very common words. Used to
 * log replies (and retry once) when the AI Tutor wanders off the lesson.
 */
import { wordKey } from './metrics';

export const OFF_VOCAB_LIMIT = 0.2;

const tokens = (text: string) => wordKey(text).split(' ').filter((t) => /[ء-ي]/.test(t));

/** Arabic word forms a reply may use: session words and sentences, plus common words. */
export function allowedForms(sessionArabic: string[], common: string[]): Set<string> {
	const set = new Set<string>();
	for (const s of [...sessionArabic, ...common]) for (const t of tokens(s)) set.add(t);
	return set;
}

/** A token counts as allowed when it is, or ends with, an allowed form plus a short prefix (ال، و، ب، ف، ه…). */
function isAllowed(token: string, allowed: Set<string>): boolean {
	if (allowed.has(token)) return true;
	for (let cut = 1; cut <= 3 && cut < token.length - 1; cut++) {
		if (allowed.has(token.slice(cut)) || allowed.has(token.slice(0, -cut))) return true;
	}
	return false;
}

export function offVocabRatio(reply: string, allowed: Set<string>): number {
	const words = tokens(reply);
	if (!words.length) return 0;
	return words.filter((w) => !isAllowed(w, allowed)).length / words.length;
}
