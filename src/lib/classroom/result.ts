/** Validates a result posted by the student's browser before it's stored. */
import type { AssignmentResult, ResultItem } from './metrics';

const MAX_ITEMS = 200;
const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');

export function cleanResult(raw: unknown): AssignmentResult | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Record<string, unknown>;
	if (!Array.isArray(r.items)) return null;
	const items: ResultItem[] = r.items.slice(0, MAX_ITEMS).map((it) => {
		const i = (it ?? {}) as Record<string, unknown>;
		return {
			prompt: str(i.prompt),
			expected: str(i.expected),
			given: str(i.given),
			correct: i.correct === true,
			words: Array.isArray(i.words) ? i.words.filter((w): w is string => typeof w === 'string').slice(0, 30).map((w) => w.slice(0, 80)) : []
		};
	});
	// The score is recounted here; the browser's own count is ignored.
	const score = items.filter((i) => i.correct).length;
	return {
		score,
		total: items.length,
		items,
		...(typeof r.note === 'string' ? { note: str(r.note, 4000) } : {}),
		...(Array.isArray(r.wordsUsed) ? { wordsUsed: r.wordsUsed.filter((w): w is string => typeof w === 'string').slice(0, 200) } : {})
	};
}
