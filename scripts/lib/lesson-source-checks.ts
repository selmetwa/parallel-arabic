/**
 * Checks shared by the hand-written lesson source builders
 * (build-lessons-v2.ts, build-speaking-v2.ts).
 */

const norm = (s: string) => s.trim().toLowerCase();

/** Every gloss used in a sentence's targetWords must be a lesson vocab gloss. */
export function checkGlosses(topicId: string, glosses: string[], used: string[], where: string): string[] {
	const known = new Set(glosses.map(norm));
	return used.filter((g) => !known.has(norm(g))).map((g) => `${topicId}: ${where} uses unknown gloss "${g}"`);
}

/** Each word alignment must match a word of the sentence, in order. */
export function checkAlignments(topicId: string, items: { arabic: string; wordAlignments: { arabic: string }[] }[]): string[] {
	const strip = (s: string) => s.replace(/[ً-ْٰ؟?!.,،:"«»]/g, '');
	const problems: string[] = [];
	for (const item of items) {
		const words = item.arabic.split(/\s+/).map(strip).filter(Boolean);
		const aligned = item.wordAlignments.flatMap((a) => a.arabic.split(/\s+/)).map(strip).filter(Boolean);
		if (words.join(' ') !== aligned.join(' ')) {
			problems.push(`${topicId}: alignments don't match "${item.arabic}"`);
		}
	}
	return problems;
}

/** Content uses standard letters only: normalizeArabicText strips چ گ پ ڤ, so typing checks would fail. */
export function checkLetters(topicId: string, source: unknown): string[] {
	const found = JSON.stringify(source).match(/[چگپڤ]/g);
	return found ? [`${topicId}: uses ${[...new Set(found)].join(' ')}; write the standard letter instead`] : [];
}
