/**
 * The lesson sheet: a session's extraction laid out for reading. No AI call,
 * just grouping. Words sit under their topic, with forms that came from the
 * same line of the notes (قمور / قمورة / قمامير) kept together; each grammar
 * point lists the sentences from class that show it.
 */
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { normalizeArabicText } from '$lib/utils/arabic-normalization';

export interface SheetGrammar {
	concept: ExtractedItem;
	sentences: ExtractedItem[];
}

export interface Sheet {
	/** [topic, clusters]; a cluster is the forms from one line of the notes. */
	words: [string, ExtractedItem[][]][];
	grammar: SheetGrammar[];
	/** Sentences from class that no grammar point claims. */
	sentences: ExtractedItem[];
	wordCount: number;
}

const norm = (s: string) => normalizeArabicText(s).replace(/\s+/g, ' ').trim();

export const isSentence = (item: ExtractedItem) => item.kind === 'vocab' && item.partOfSpeech === 'sentence';

/** Kept items in note order (everything when nothing was chosen yet). */
export function keptItems(items: ExtractedItem[], selection: number[] | null | undefined): ExtractedItem[] {
	if (!selection) return items;
	const keep = new Set(selection);
	return items.filter((_, i) => keep.has(i));
}

export function buildSheet(items: ExtractedItem[], selection?: number[] | null): Sheet {
	const kept = keptItems(items, selection);
	const words = kept.filter((i) => i.kind === 'vocab' && !isSentence(i));
	const sentences = kept.filter(isSentence);
	const concepts = kept.filter((i) => i.kind === 'concept');

	const topics = new Map<string, ExtractedItem[][]>();
	for (const w of words) {
		const clusters = topics.get(w.group) ?? [];
		const line = norm(w.sourceLine);
		const same = line ? clusters.find((c) => norm(c[0].sourceLine) === line) : undefined;
		if (same) same.push(w);
		else clusters.push([w]);
		topics.set(w.group, clusters);
	}

	// A grammar point claims the sentences whose line its sourceLine quotes (lines joined by " || ").
	const claimed = new Set<ExtractedItem>();
	const grammar = concepts.map((concept) => {
		const quoted = concept.sourceLine.split('||').map(norm).filter(Boolean);
		const own = sentences.filter((s) => {
			const line = norm(s.sourceLine);
			const ar = norm(s.arabic);
			return quoted.some((q) => (line && (q.includes(line) || line.includes(q))) || (ar && q.includes(ar)));
		});
		own.forEach((s) => claimed.add(s));
		return { concept, sentences: own };
	});

	return {
		words: [...topics.entries()],
		grammar,
		sentences: sentences.filter((s) => !claimed.has(s)),
		wordCount: words.length
	};
}
