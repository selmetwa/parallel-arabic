/**
 * Word of the day for the iOS widget: common everyday words, one list per
 * dialect (<dialect>.txt here, one `arabic | transliteration | english` per
 * line, easiest first). Each day moves one step along the list, so it never
 * runs out; words already in the learner's deck are skipped.
 */
import { daysBetween } from '$lib/helpers/streak';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';

export interface DayWord {
	arabic: string;
	transliteration: string;
	english: string;
}

/**
 * Reads a list written in `## topic` sections, easiest words first in each, and
 * takes one word from each topic in turn, so the days don't run through a
 * whole topic (all the numbers) in a row.
 */
export function parseWordList(text: string): DayWord[] {
	const sections: DayWord[][] = [[]];
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (line.startsWith('## ')) {
			sections.push([]);
			continue;
		}
		if (!line || line.startsWith('#')) continue;
		const [arabic, transliteration, english] = line.split('|').map((part) => part.trim());
		if (arabic && transliteration && english) sections[sections.length - 1].push({ arabic, transliteration, english });
	}
	const out: DayWord[] = [];
	for (let i = 0; sections.some((s) => i < s.length); i++) {
		for (const s of sections) if (i < s.length) out.push(s[i]);
	}
	return out;
}

const files = import.meta.glob('./*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lists: Record<string, DayWord[]> = Object.fromEntries(
	Object.entries(files).map(([path, text]) => [path.slice(2, -4), parseWordList(text)])
);

export const FALLBACK_DIALECT = 'egyptian-arabic';

export function wordList(dialect: string | null | undefined): DayWord[] {
	return lists[dialect ?? ''] ?? lists[FALLBACK_DIALECT] ?? [];
}

/** Day 0 of the rotation. Any fixed date works; it only sets where the lists start. */
const EPOCH = '2026-01-01';

/** Adds `n` days to a YYYY-MM-DD key. */
export function addDays(day: string, n: number): string {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * The words for `count` days from `today` (YYYY-MM-DD): the list from today's
 * place onward, minus words already saved, one per day.
 */
export function pickDayWords(
	list: DayWord[],
	today: string,
	saved: Set<string>,
	count: number
): (DayWord & { day: string })[] {
	if (!list.length) return [];
	const start = ((daysBetween(EPOCH, today) % list.length) + list.length) % list.length;
	const out: (DayWord & { day: string })[] = [];
	for (let i = 0; i < list.length && out.length < count; i++) {
		const word = list[(start + i) % list.length];
		if (saved.has(normalizeArabicText(word.arabic).trim())) continue;
		out.push({ ...word, day: addDays(today, out.length) });
	}
	// Everything saved already: show the list as it comes.
	for (let i = 0; out.length < count; i++) out.push({ ...list[(start + i) % list.length], day: addDays(today, out.length) });
	return out;
}
