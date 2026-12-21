/**
 * What the course-unit beats play, built by scripts/build-neighborhood-story.ts
 * into static/neighborhood/story/a1/<unit>.json and fetched when a beat opens.
 */
import type { ConversationLine, LessonStepV2, SentenceItem, VocabItem } from '$lib/schemas/lesson-v2-schema';
import type { Gender } from './chapters';
import type { StoryScript } from './story/types';

type Fem = { arabic: string; arabicTashkeel: string; transliteration: string; english: string };
export type StoryLine = ConversationLine & { fem?: Fem };

export interface UnitContent {
	unit: string;
	title: string;
	vocab: VocabItem[];
	lessons: LessonStepV2[][];
	exchanges: StoryScript | null;
	conversations: {
		title: string;
		roles: { a: string; b: string };
		learnerRole: 'a' | 'b';
		lines: StoryLine[];
		comprehension?: { question: string; options: string[]; correctIndex: number };
	}[];
	readings: { title: string; sentences: SentenceItem[]; checks: { sentence: number; options: string[]; correctIndex: number }[] }[];
}

const cache = new Map<string, Promise<UnitContent>>();

export function loadUnit(unit: string): Promise<UnitContent> {
	let hit = cache.get(unit);
	if (!hit) {
		hit = fetch(`/neighborhood/story/a1/${unit}.json`).then((r) => {
			if (!r.ok) throw new Error(`Couldn't load ${unit}`);
			return r.json();
		});
		hit.catch(() => cache.delete(unit));
		cache.set(unit, hit);
	}
	return hit;
}

/** A line as a woman player says or hears it. Word glosses are rebuilt word by word when the counts match. */
export function lineFor(line: StoryLine, gender: Gender): StoryLine {
	if (gender !== 'f' || !line.fem) return line;
	const words = line.fem.arabic.split(/\s+/);
	const sounds = line.fem.transliteration.split(/\s+/);
	const wordAlignments =
		words.length === sounds.length && words.length === line.wordAlignments.length
			? words.map((arabic, i) => ({ arabic, transliteration: sounds[i], english: line.wordAlignments[i].english }))
			: [];
	return { ...line, ...line.fem, wordAlignments };
}
