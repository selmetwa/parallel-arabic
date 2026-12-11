/**
 * Word-by-word speaking feedback: which words of the target sentence the
 * learner said, nearly said, or left out.
 *
 * Both sides are folded with foldForMatch (spoken-match.ts) so recognizer
 * quirks (digits, formal spellings, ق/ء) are not counted as mistakes. The
 * transcript is then aligned to the target in order, so a word said in the
 * right place counts and a repeated or extra word does not steal a later match.
 */
import levenshtein from 'fast-levenshtein';
import { foldForMatch } from '$lib/utils/spoken-match';

export type WordStatus = 'ok' | 'close' | 'missed';

export interface WordScore {
	/** One entry per word of the target, in order. */
	words: { index: number; status: WordStatus }[];
	/** Indexes of target words that were not said. */
	missed: number[];
	/** 0–100. */
	score: number;
}

/** A sentence passes when it is at least this good. */
export const WORD_PASS_SCORE = 70;

const OK = 0.8;
const CLOSE = 0.5;

function similarity(a: string, b: string): number {
	if (!a || !b) return 0;
	const max = Math.max(a.length, b.length);
	return 1 - levenshtein.get(a, b) / max;
}

/** The words of `arabic`, split the same way scoreWords counts them. */
export function targetWords(arabic: string): string[] {
	return arabic.split(/\s+/).filter(Boolean);
}

export function scoreWords(target: string, heard: string, dialect: string): WordScore {
	const t = targetWords(target).map((w) => foldForMatch(w, dialect));
	const h = foldForMatch(heard, dialect).split(' ').filter(Boolean);

	// Order-preserving alignment that maximizes total similarity (weighted LCS).
	const best: number[][] = Array.from({ length: t.length + 1 }, () => new Array(h.length + 1).fill(0));
	for (let i = 1; i <= t.length; i++) {
		for (let j = 1; j <= h.length; j++) {
			const sim = similarity(t[i - 1], h[j - 1]);
			const pair = sim >= CLOSE ? best[i - 1][j - 1] + sim : -1;
			best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], pair);
		}
	}

	const matched = new Array<number>(t.length).fill(0);
	for (let i = t.length, j = h.length; i > 0 && j > 0; ) {
		const sim = similarity(t[i - 1], h[j - 1]);
		if (sim >= CLOSE && best[i][j] === best[i - 1][j - 1] + sim) {
			matched[i - 1] = sim;
			i--;
			j--;
		} else if (best[i - 1][j] >= best[i][j - 1]) i--;
		else j--;
	}

	const words = matched.map((sim, index) => ({
		index,
		status: (sim >= OK ? 'ok' : sim >= CLOSE ? 'close' : 'missed') as WordStatus
	}));
	const total = matched.reduce((sum, sim) => sum + sim, 0);
	return {
		words,
		missed: words.filter((w) => w.status === 'missed').map((w) => w.index),
		score: t.length ? Math.round((total / t.length) * 100) : 0
	};
}

/** Score against several acceptable answers and keep the best one. */
export function scoreBest(targets: string[], heard: string, dialect: string): WordScore & { target: number } {
	let pick = { ...scoreWords(targets[0], heard, dialect), target: 0 };
	targets.slice(1).forEach((target, k) => {
		const s = scoreWords(target, heard, dialect);
		if (s.score > pick.score) pick = { ...s, target: k + 1 };
	});
	return pick;
}
