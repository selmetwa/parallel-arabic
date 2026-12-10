/**
 * Simple counts for the tutor's student page: every word from every session,
 * with how often the student got it right or wrong in graded work. No mastery model.
 */
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';
import { isSentence, keptItems } from './sheet';

export interface ResultItem {
	/** What the student was asked, e.g. the English sentence or the word. */
	prompt: string;
	expected: string;
	given: string;
	correct: boolean;
	/** Arabic of the session words this item tested. */
	words: string[];
}

export interface AssignmentResult {
	score: number;
	total: number;
	items: ResultItem[];
	/** Speaking: what was heard. Chat: the transcript is on the conversation. */
	note?: string;
	/** Chat: session words the student used. */
	wordsUsed?: string[];
	/** Seconds from start to finish. */
	seconds?: number;
}

export interface WordStat {
	item: ExtractedItem;
	sessionId: string;
	sessionDate: number;
	right: number;
	wrong: number;
}

/** A spoken sentence passes at this similarity (0–100) to the target, the "Great job" band of the speaking screen. */
export const SPEAKING_PASS = 70;

export const wordKey = (arabic: string) => normalizeArabicText(arabic).replace(/\s+/g, ' ').trim();

/** "Missed often": wrong at least twice and more often than right. */
export const missedOften = (s: Pick<WordStat, 'right' | 'wrong'>) => s.wrong >= 2 && s.wrong > s.right;

interface SessionWords {
	id: string;
	session_date: number | null;
	created_at: number;
	selection: number[] | null;
	extraction: { items: ExtractedItem[] };
}

/** Every kept word across sessions (first session wins for repeats), with ✓/✗ counts; missed-often first. */
export function wordStats(sessions: SessionWords[], results: AssignmentResult[]): WordStat[] {
	const counts = new Map<string, { right: number; wrong: number }>();
	for (const r of results) {
		for (const it of r.items) {
			for (const w of new Set(it.words.map(wordKey))) {
				const c = counts.get(w) ?? { right: 0, wrong: 0 };
				if (it.correct) c.right++;
				else c.wrong++;
				counts.set(w, c);
			}
		}
	}

	const seen = new Set<string>();
	const stats: WordStat[] = [];
	const oldestFirst = [...sessions].sort((a, b) => (a.session_date ?? a.created_at) - (b.session_date ?? b.created_at));
	for (const s of oldestFirst) {
		for (const item of keptItems(s.extraction.items, s.selection)) {
			if (item.kind !== 'vocab' || isSentence(item)) continue;
			const key = wordKey(item.arabic);
			if (!key || seen.has(key)) continue;
			seen.add(key);
			const c = counts.get(key) ?? { right: 0, wrong: 0 };
			stats.push({ item, sessionId: s.id, sessionDate: s.session_date ?? s.created_at, ...c });
		}
	}
	return stats.sort((a, b) => Number(missedOften(b)) - Number(missedOften(a)) || b.sessionDate - a.sessionDate);
}

/** The words of `vocab` an Arabic text uses (whole words or a phrase), for tagging result items. */
export function wordsIn(text: string, vocab: string[]): string[] {
	const t = ` ${wordKey(text)} `;
	return vocab.filter((v) => {
		const k = wordKey(v);
		if (!k) return false;
		if (k.includes(' ')) return t.includes(` ${k} `) || t.includes(k);
		// Allow short prefixes/suffixes Arabic attaches (ال، ب، و، ها، ني…).
		return t.split(' ').some((tok) => tok === k || (tok.includes(k) && tok.length - k.length <= 3));
	});
}
