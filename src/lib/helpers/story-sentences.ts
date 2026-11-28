/**
 * Shared by the story page and the story reader.
 */

interface MaybeSentence {
	arabic?: { text?: unknown };
	english?: { text?: unknown };
	transliteration?: { text?: unknown };
	arabicTashkeel?: { text?: string };
}

const hasText = (field?: { text?: unknown }) =>
	typeof field?.text === 'string' && field.text.trim() !== '';

/** Drops sentences missing any of Arabic, English or transliteration. */
export function filterValidSentences<T extends MaybeSentence>(sentences: T[]): T[] {
	return sentences.filter(
		(s) => !!s && hasText(s.arabic) && hasText(s.english) && hasText(s.transliteration)
	);
}

export function stripTashkeel(text: string): string {
	return text.replace(/[ً-ٟؐ-ؚۖ-ۜ۟-۪ۤۧۨ-ۭ]/g, '');
}

const wordCount = (text: string) => text.trim().split(/\s+/).filter((w) => w.length > 0).length;

/** True when the tashkeel text has real diacritics and lines up word for word with the Arabic. */
export function sentenceHasValidTashkeel(s: {
	arabic: { text: string };
	arabicTashkeel?: { text?: string };
}): boolean {
	const tashkeelText = s.arabicTashkeel?.text;
	if (!tashkeelText) return false;
	if (stripTashkeel(tashkeelText) === tashkeelText) return false;
	return wordCount(s.arabic.text) === wordCount(stripTashkeel(tashkeelText));
}
