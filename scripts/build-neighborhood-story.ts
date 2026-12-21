#!/usr/bin/env node
/**
 * Build the Neighborhood's A1 beats from the course units
 * (docs/plans/2026-12-19-neighborhood-lessons.md).
 *
 * Reads content/lessons-v2/egyptian-arabic/<unit>.json (the lesson track) and
 * content/speaking-v2/egyptian-arabic/<unit>.json (the speaking track) for
 * every unit a chapter covers, and writes:
 *
 *   src/lib/neighborhood/story/a1/outline.generated.json   beats + vocab per unit (small, shared)
 *   static/neighborhood/story/a1/<unit>.json               what each beat plays (fetched when it opens)
 *
 * Usage: npm run build:neighborhood
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { A1_CHAPTERS } from '../src/lib/neighborhood/story/a1/index';
import { UNIT_CAST } from '../src/lib/neighborhood/story/a1/units';
import { feminineOf, FEMININE_LINES } from '../src/lib/neighborhood/story/a1/feminine';
import { CAST } from '../src/lib/neighborhood/cast';
import type { LessonStepV2, SentenceItem, VocabItem } from '../src/lib/schemas/lesson-v2-schema';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const LESSONS = join(ROOT, 'content', 'lessons-v2', 'egyptian-arabic');
const SPEAKING = join(ROOT, 'content', 'speaking-v2', 'egyptian-arabic');
const OUTLINE = join(ROOT, 'src', 'lib', 'neighborhood', 'story', 'a1', 'outline.generated.json');
const OUT = join(ROOT, 'static', 'neighborhood', 'story', 'a1');

/** Drills kept per lesson part, by type: enough to practise every word, short enough for a game. */
const DRILLS: Record<string, number> = { 'multiple-choice': 4, translate: 3, reorder: 3, speaking: 3 };

type Line = SentenceItem & { speaker?: 'a' | 'b'; keyWords?: string[]; fem?: Omit<SentenceItem, 'wordAlignments'> };

interface Lesson {
	title: string;
	vocab: VocabItem[];
	steps: LessonStepV2[];
}
interface Speaking {
	roles: { a: string; b: string };
	learnerRole: 'a' | 'b';
	conversations: { title: string; targetWords: string[]; lines: Line[]; comprehension?: { question: string; options: string[]; correctIndex: number } }[];
	exchanges: { prompt: Line; reply: Line; keyWords: string[] }[];
}

const used = new Set<string>();

/** Applies the unit's renames to every string in it. */
function rename<T>(value: T, renames: [string, string][] = []): T {
	if (!renames.length) return value;
	let json = JSON.stringify(value);
	for (const [from, to] of renames) json = json.split(from).join(to);
	return JSON.parse(json);
}

/** Adds the feminine version where there is one (`fem`), for players who are women. */
function withFem(line: Line): Line {
	const fem = feminineOf(line.arabic);
	if (!fem) return line;
	used.add(line.arabic);
	return {
		...line,
		fem: { arabic: fem.arabic, arabicTashkeel: fem.arabicTashkeel, transliteration: fem.transliteration, english: fem.english ?? line.english }
	};
}

/** Splits the lesson at its reading passages and keeps the vocab and a sample of drills in each part. */
function lessonParts(lesson: Lesson): LessonStepV2[][] {
	const parts: LessonStepV2[][] = [[]];
	for (const step of lesson.steps) {
		if (step.type === 'reading') {
			if (parts[parts.length - 1].length) parts.push([]);
			continue;
		}
		parts[parts.length - 1].push(step);
	}
	// Two parts: everything before the first passage, then the rest.
	const merged = [parts[0], parts.slice(1).flat()].filter((p) => p.length);
	return merged.map((steps) => {
		const counts: Record<string, number> = {};
		return steps.filter((s) => {
			if (s.type === 'vocab-intro') return true;
			const cap = DRILLS[s.type];
			if (!cap) return false; // content, tutor-conversation
			counts[s.type] = (counts[s.type] ?? 0) + 1;
			return counts[s.type] <= cap;
		});
	});
}

/** The unit's exchanges as a scripted scene: wrong replies are other exchanges' replies that share no key words. */
function exchangesScript(unit: string, speaking: Speaking) {
	const ex = speaking.exchanges;
	const lines: Record<string, { speaker: 'npc' | 'you'; english: string }> = {
		sorry: { speaker: 'npc', english: 'Sorry? Again, please.' }
	};
	const text: Record<string, { arabic: string; transliteration: string; fem?: { arabic: string; transliteration: string; english: string } }> = {
		sorry: { arabic: 'نَعَم؟ تاني لَو سَمَحْت.', transliteration: 'na3am? tani law sama7t.' }
	};
	const put = (id: string, speaker: 'npc' | 'you', l: Line) => {
		const line = withFem(l);
		lines[id] = { speaker, english: line.english };
		text[id] = {
			arabic: line.arabicTashkeel || line.arabic,
			transliteration: line.transliteration,
			...(line.fem
				? { fem: { arabic: line.fem.arabicTashkeel || line.fem.arabic, transliteration: line.fem.transliteration, english: line.fem.english } }
				: {})
		};
	};
	const turns = ex.map((e, i) => {
		put(`n${i}`, 'npc', e.prompt);
		put(`y${i}`, 'you', e.reply);
		const words = new Set(e.keyWords);
		const wrong = ex
			.map((other, j) => ({ other, j }))
			.filter(({ other, j }) => j !== i && other.reply.arabic !== e.reply.arabic && !other.keyWords.some((w) => words.has(w)))
			.slice(0, 2)
			.map(({ j }) => ({ line: `y${j}`, ok: false }));
		return { id: `t${i}`, npc: `n${i}`, choices: [{ line: `y${i}`, ok: true }, ...wrong] };
	});
	return { id: `${unit}-exchanges`, lines, turns, text };
}

/** Two "what does this sentence mean?" checks per passage, from its own sentences. */
function readingChecks(sentences: SentenceItem[]) {
	if (sentences.length < 3) return [];
	return [1, sentences.length - 1].map((i) => {
		const others = sentences.filter((_, j) => j !== i).map((s) => s.english);
		const options = [sentences[i].english, ...others.slice(0, 3)];
		// Rotate so the right answer isn't always first.
		const shift = i % options.length;
		const rotated = [...options.slice(shift), ...options.slice(0, shift)];
		return { sentence: i, options: rotated, correctIndex: rotated.indexOf(sentences[i].english) };
	});
}

const outline: Record<string, unknown> = {};
mkdirSync(OUT, { recursive: true });

for (const chapter of A1_CHAPTERS) {
	for (const unit of chapter.units) {
		const cast = UNIT_CAST[unit];
		const lesson = rename(JSON.parse(readFileSync(join(LESSONS, `${unit}.json`), 'utf-8')) as Lesson, cast?.renames);
		const speakingPath = join(SPEAKING, `${unit}.json`);
		const speaking = existsSync(speakingPath)
			? rename(JSON.parse(readFileSync(speakingPath, 'utf-8')) as Speaking, cast?.renames)
			: null;
		if (speaking && !cast) throw new Error(`${unit} has speaking material but no cast in units.ts`);

		const parts = lessonParts(lesson);
		const readings = lesson.steps
			.filter((s): s is Extract<LessonStepV2, { type: 'reading' }> => s.type === 'reading')
			.map((s) => ({ title: s.title, sentences: s.sentences, checks: readingChecks(s.sentences) }));

		const name = cast ? CAST[cast.characterId].name : '';
		const content = {
			unit,
			title: lesson.title,
			vocab: lesson.vocab,
			lessons: parts,
			exchanges: speaking ? exchangesScript(unit, speaking) : null,
			conversations: speaking
				? speaking.conversations.map((c) => ({
						title: c.title,
						roles: { a: name, b: 'You' },
						learnerRole: speaking.learnerRole,
						lines: c.lines.map(withFem),
						comprehension: c.comprehension
					}))
				: [],
			readings
		};
		writeFileSync(join(OUT, `${unit}.json`), JSON.stringify(content));

		// Lesson A, chat, lesson B, conversation, reading: learn a bit, use it, learn more, use it.
		const practice = (mode: 'exchanges' | 'conversation' | 'reading') =>
			cast && { kind: 'practice', mode, characterId: cast.characterId, place: cast.place, brief: cast.briefs[mode] };
		const beats = [
			parts[0] && { kind: 'lesson', part: 0, title: `${lesson.title}${parts.length > 1 ? ': part 1' : ''}` },
			speaking?.exchanges.length && practice('exchanges'),
			parts[1] && { kind: 'lesson', part: 1, title: `${lesson.title}: part 2` },
			speaking?.conversations.length && practice('conversation'),
			readings.length && practice('reading')
		].filter(Boolean);

		outline[unit] = {
			title: lesson.title,
			vocab: lesson.vocab.map((v) => ({ arabic: v.arabicTashkeel || v.arabic, transliteration: v.transliteration, english: v.english })),
			beats
		};
		const drills = parts.reduce((n, p) => n + p.filter((s) => s.type !== 'vocab-intro').length, 0);
		console.log(`${unit}: ${beats.length} beats, ${lesson.vocab.length} words, ${drills} drills, ${readings.length} readings, ${content.conversations.length} conversations`);
	}
}

writeFileSync(OUTLINE, JSON.stringify(outline, null, '\t') + '\n');
const unused = FEMININE_LINES.filter((l) => !used.has(l));
if (unused.length) console.warn(`feminine.ts lines that matched nothing: ${unused.join(' | ')}`);
console.log(`wrote ${Object.keys(outline).length} units`);
