/**
 * Practice made from a learner's own tutor notes, beyond the lesson: games, a
 * story, a quiz and the sheet. Shared by the pages and the API. What's kept per
 * note lives on tutor_lesson.extraction.practice.
 */
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import type { GameWord } from '$lib/games/word-pool';
import type { GeneratedStory } from '$lib/server/classroom/story';
import type { AssignmentResult, ResultItem } from '$lib/classroom/metrics';
import { isSentence, keptItems } from '$lib/classroom/sheet';
import { wordKey } from '$lib/classroom/metrics';
import { audioFor } from '$lib/games/game-audio';
import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';

export type PracticeKind = 'quiz' | 'story' | 'game';

export interface PracticeResult extends AssignmentResult {
	kind: PracticeKind;
	at: number;
}

/** The latest story made from a note: a generated_story row, read in the app's story reader. */
export interface NoteStory {
	id: string;
	title: string;
	createdAt: number;
}

export interface NotePractice {
	story?: NoteStory;
	/** Newest last; only the latest MAX_RESULTS are kept. */
	results?: PracticeResult[];
}

export const MAX_RESULTS = 30;
export const TITLE_MAX = 80;

/** A title the learner typed, tidied; null when there's nothing usable. */
export function cleanTitle(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const t = raw.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX).trim();
	return t || null;
}

export function addResult(practice: NotePractice | undefined, result: PracticeResult): NotePractice {
	const results = [...(practice?.results ?? []), result].slice(-MAX_RESULTS);
	return { ...practice, results };
}

/** Builds a result from answered items, the score being how many were right. */
export function practiceResult(kind: PracticeKind, items: ResultItem[], at = Date.now()): PracticeResult {
	return { kind, at, items, score: items.filter((i) => i.correct).length, total: items.length };
}

/** A note's kept words: vocab only, not whole sentences, repeats removed. */
export function noteWords(items: ExtractedItem[], selection: number[] | null | undefined): ExtractedItem[] {
	const seen = new Set<string>();
	return keptItems(items, selection).filter((i) => {
		if (i.kind !== 'vocab' || isSentence(i)) return false;
		const k = wordKey(i.arabic);
		if (!k || seen.has(k)) return false;
		seen.add(k);
		return true;
	});
}

/** Words in the shape the games take; spoken in the dialect's voice. */
export function toGameWords(words: ExtractedItem[], dialect: string): GameWord[] {
	return words.map((w, i) => {
		const arabic = w.arabicTashkeel || w.arabic;
		const plain = stripArabicDiacritics(w.arabic).replace(/\s+/g, ' ').trim();
		return {
			id: `n${i}`,
			arabic,
			plain,
			english: w.english,
			transliteration: w.transliteration,
			audioUrl: audioFor(plain, dialect)
		};
	});
}

/** The dialect most of their notes are in. */
export function mainDialect(notes: { dialect: string }[]): string | null {
	const counts = new Map<string, number>();
	for (const n of notes) counts.set(n.dialect, (counts.get(n.dialect) ?? 0) + 1);
	return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Every note's kept words in one dialect, newest note first, repeats removed. */
export function mergeNoteWords(notes: { dialect: string; selection: number[] | null; extraction: { items: ExtractedItem[] } }[], dialect: string) {
	const seen = new Set<string>();
	return notes
		.filter((n) => n.dialect === dialect)
		.flatMap((n) => noteWords(n.extraction.items, n.selection))
		.filter((w) => {
			const k = wordKey(w.arabic);
			if (seen.has(k)) return false;
			seen.add(k);
			return true;
		});
}

// ── Quiz ──────────────────────────────────────────────────────────────────

export type QuizQuestionKind = 'meaning' | 'arabic' | 'listen';

export interface QuizOption {
	label: string;
	/** Arabic options are shown right to left with the transliteration under them. */
	transliteration?: string;
}

export interface QuizQuestion {
	kind: QuizQuestionKind;
	word: GameWord;
	/** Shown as the question: the Arabic (meaning), the English (arabic) or nothing (listen). */
	prompt: string;
	options: QuizOption[];
	correctIndex: number;
}

export const QUIZ_LENGTH = 10;
export const QUIZ_MIN_WORDS = 4;

function shuffled<T>(list: T[], rand: () => number): T[] {
	const a = [...list];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

/**
 * Up to QUIZ_LENGTH questions over different words, cycling through the three
 * kinds. Listening needs audio, so words without it get one of the other two.
 * Wrong options are other words from the same notes, never one with the same
 * meaning or spelling as the answer.
 */
export function buildNoteQuiz(words: GameWord[], rand: () => number = Math.random): QuizQuestion[] {
	if (words.length < QUIZ_MIN_WORDS) return [];
	const picked = shuffled(words, rand).slice(0, QUIZ_LENGTH);
	const kinds: QuizQuestionKind[] = ['meaning', 'arabic', 'listen'];

	return picked.map((word, i) => {
		let kind = kinds[i % kinds.length];
		if (kind === 'listen' && !word.audioUrl) kind = i % 2 ? 'meaning' : 'arabic';

		const others = shuffled(
			words.filter(
				(w) => w !== word && w.english.toLowerCase() !== word.english.toLowerCase() && w.plain !== word.plain
			),
			rand
		);
		const distractors: GameWord[] = [];
		for (const w of others) {
			if (distractors.length === 3) break;
			const clash = distractors.some(
				(d) => d.plain === w.plain || d.english.toLowerCase() === w.english.toLowerCase()
			);
			if (!clash) distractors.push(w);
		}

		const choices = shuffled([word, ...distractors], rand);
		const asArabic = kind !== 'meaning';
		return {
			kind,
			word,
			prompt: kind === 'meaning' ? word.arabic : kind === 'arabic' ? word.english : '',
			options: choices.map((c) =>
				asArabic ? { label: c.arabic, transliteration: c.transliteration } : { label: c.english }
			),
			correctIndex: choices.indexOf(word)
		};
	});
}

// ── Story word choice ─────────────────────────────────────────────────────

export const STORY_CANDIDATES = 14;

/**
 * The words offered to the story writer: at most STORY_CANDIDATES, from the
 * note's biggest topic groups first so they're likely to fit one scene, and
 * missed words before others within a group. The writer picks a few of these;
 * it is never asked to use them all.
 */
export function storyCandidates(words: ExtractedItem[], missed: Set<string> = new Set()): ExtractedItem[] {
	const groups = new Map<string, ExtractedItem[]>();
	for (const w of words) {
		const list = groups.get(w.group) ?? [];
		list.push(w);
		groups.set(w.group, list);
	}
	const ordered = [...groups.values()]
		.sort((a, b) => b.length - a.length)
		.flatMap((g) => [...g].sort((a, b) => Number(missed.has(wordKey(b.arabic))) - Number(missed.has(wordKey(a.arabic)))));
	return ordered.slice(0, STORY_CANDIDATES);
}

// ── Story ─────────────────────────────────────────────────────────────────

/** The generated story in the shape the story reader reads (createStorySchema). */
export function toReaderStory(story: GeneratedStory, noteTitle: string, words: ExtractedItem[]) {
	const used = new Set(story.wordsUsed.map(wordKey));
	return {
		title: { arabic: story.titleArabic || story.title, english: story.title },
		description: { arabic: '', english: `A story from your notes: ${noteTitle}` },
		sentences: story.sentences.map((s) => ({
			arabic: { text: s.arabic },
			arabicTashkeel: { text: s.arabicTashkeel || s.arabic },
			english: { text: s.english },
			transliteration: { text: s.transliteration },
			wordAlignments: s.wordAlignments
		})),
		keyVocab: words
			.filter((w) => used.has(wordKey(w.arabic)))
			.map((w) => ({ arabic: w.arabic, english: w.english, transliteration: w.transliteration })),
		quiz: {
			questions: story.questions.map((q) => {
				const options = q.options.map((text, i) => ({ id: `opt${i + 1}`, text, isCorrect: i === q.correctIndex }));
				return {
					question: q.question,
					options,
					correctAnswerId: options[q.correctIndex].id,
					optionLanguage: 'english' as const,
					hint: {}
				};
			})
		}
	};
}
