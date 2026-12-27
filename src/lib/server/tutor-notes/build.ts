/**
 * Builds one practice lesson from the words a learner kept, saves their words
 * for review, and stores the lesson. Runs inside the build request (~1–2 min).
 */
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '$lib/supabaseClient';
import { getDialectName, getDialectSystemInstruction, getLessonFormatRules } from '$lib/data/dialect-rules-v2';
import type { VarietyInfo } from '$lib/constants/varieties';
import { generatedLessonV2Schema, type VocabItem } from '$lib/schemas/lesson-v2-schema';
import { assembleLessonV2, recurrenceHistogram } from '$lib/server/assemble-lesson-v2';
import {
	buildAi,
	generatePassages,
	generatePool,
	generateScenario,
	type GenerationContext
} from '$lib/server/lesson-v2-generation';
import { saveTutorLesson } from '$lib/helpers/lesson-file-helper';
import { trackActivitySimple } from '$lib/helpers/track-activity';
import { TUTOR_LESSON_MODES, type TutorLessonMode } from '$lib/constants/tutor-lesson-modes';
import { generateConceptExamples } from './extract';
import { orderedVocabIndexes, selectedConcepts, selectedVocab, splitSelection, tutorSentences, wordsUsedIn } from './prepare';
import { insertTutorLesson, updateTutorLesson, type TutorLessonRow } from './store';

export const MIN_WORDS = 4;
// Keeps the build under the 300 s function limit (~3 s of generation per word) and the lesson under an hour.
// Class sessions use it as their cap; a learner's own notes split at their mode's wordsPerLesson.
export const MAX_WORDS = 80;
// More kept words than one lesson holds are split into several lessons; this caps the total.
export const MAX_TOTAL_WORDS = 500;

/**
 * How each kind of lesson is built. Notes without a mode (class sessions, and
 * notes built before there was a choice) are comprehensive.
 */
const BUILD: Record<
	TutorLessonMode,
	{ minRecurrence: number; targetRecurrence: number; writing: boolean; exercises?: ('reorder' | 'translate')[]; poolPerWord: number; extras: boolean; introText: string }
> = {
	quick: {
		minRecurrence: 2,
		targetRecurrence: 3,
		writing: false,
		// Build a sentence or pick its meaning: nothing to type or say out loud.
		exercises: ['reorder', 'translate'],
		poolPerWord: 2,
		extras: false,
		introText: 'A quick refresh of the words from your tutor notes: spot each one, then use it in a sentence.'
	},
	comprehensive: {
		minRecurrence: 4,
		targetRecurrence: 5,
		writing: true,
		poolPerWord: 3,
		extras: true,
		introText:
			'These are the words from your tutor notes. Each one comes back about five times: ' +
			'recognising it, writing it, and using it in sentences.'
	}
};

export const lessonMode = (row: Pick<TutorLessonRow, 'extraction'>): TutorLessonMode => row.extraction.mode ?? 'comprehensive';

/** Adds the kept words to the learner's review deck as new cards, skipping ones already saved. */
export async function saveWords(userId: string, dialect: string, vocab: VocabItem[]) {
	const { data: existing } = await supabase
		.from('saved_word')
		.select('arabic_word')
		.eq('user_id', userId)
		.in('arabic_word', vocab.map((v) => v.arabic));
	const have = new Set((existing ?? []).map((r) => r.arabic_word));
	const now = Date.now();
	const rows = vocab
		.filter((v) => !have.has(v.arabic))
		.map((v) => ({
			id: uuidv4(),
			user_id: userId,
			arabic_word: v.arabic,
			english_word: v.english,
			transliterated_word: v.transliteration,
			dialect,
			created_at: now
		}));
	if (!rows.length) return;
	const { error } = await supabase.from('saved_word').insert(rows);
	if (error) throw new Error(`Failed to save words for review: ${error.message}`);
	trackActivitySimple(userId, 'saved_word', rows.length).catch(() => {});
}

type LessonSource = Pick<TutorLessonRow, 'id' | 'title' | 'dialect' | 'source_text' | 'extraction'>;

/** Generates and assembles the lesson from the kept items. No database or storage writes. */
export async function generateTutorLesson(row: LessonSource, selection: number[], variety?: VarietyInfo) {
	const { items } = row.extraction;
	const vocab = selectedVocab(items, selection);
	if (vocab.length < MIN_WORDS) throw new Error(`Pick at least ${MIN_WORDS} words to build a lesson.`);
	if (vocab.length > MAX_WORDS) throw new Error(`Pick at most ${MAX_WORDS} words for one lesson.`);
	const concepts = selectedConcepts(items, selection);
	const mode = lessonMode(row);
	const plan = BUILD[mode];

	const ai = buildAi();
	const ctx: GenerationContext = {
		ai,
		system: getDialectSystemInstruction(row.dialect, variety),
		rules: getLessonFormatRules(),
		dialectName: getDialectName(row.dialect),
		lessonLabel: `the learner's own tutor notes ("${row.title}")`,
		difficulty: "simple, everyday (match the difficulty of the learner's notes)",
		levelPhrase: "at the level of the learner's notes",
		vocab
	};

	const fromTutor = tutorSentences(row.source_text);
	// The pool is sequential (each batch targets the words still short); the rest runs alongside it.
	const [pool, examples, passages, scenario] = await Promise.all([
		generatePool(ctx, {
			targetPerWord: plan.poolPerWord,
			batchSize: 15,
			maxBatches: Math.ceil(vocab.length / 7) + 1,
			extraInstructions: [
				'Besides the lesson vocabulary, use only very common words (pronouns, prepositions, basic verbs).',
				...(fromTutor.length
					? [`The learner's tutor wrote these sentences; include them word for word where they fit: ${fromTutor.join(' / ')}`]
					: [])
			]
		}),
		generateConceptExamples(ai, concepts, vocab, row.dialect, variety).catch((e) => {
			console.warn('[tutor-notes] concept examples failed, using the patterns only:', e);
			return [];
		}),
		// A quick refresh has no reading passage or roleplay.
		plan.extras ? generatePassages(ctx, 1, '5 to 7 short, simple sentences') : Promise.resolve([]),
		plan.extras ? generateScenario(ctx) : Promise.resolve(null)
	]);
	if (pool.length < 5) throw new Error('Could not write enough practice sentences. Try again.');

	const lesson = generatedLessonV2Schema.parse(
		assembleLessonV2({
			topicId: `tutor-${row.id}`,
			title: row.title,
			dialect: row.dialect,
			level: 'B1',
			objectives: [],
			vocab,
			pool,
			passages,
			scenario,
			writing: plan.writing,
			exercises: plan.exercises,
			minRecurrence: plan.minRecurrence,
			targetRecurrence: plan.targetRecurrence,
			introText: plan.introText,
			concepts: concepts.map((c, i) => {
				const own = examples.filter((e) => e.concept.replace(/\D/g, '') === String(i + 1));
				// The extracted pattern's "english" is the concept label, so it's only a fallback example.
				// A quick refresh keeps each grammar card to one example.
				const shown = own.length ? (mode === 'quick' ? own.slice(0, 1) : own) : [c];
				return { title: c.english, text: c.explanation, examples: shown, words: wordsUsedIn(vocab, shown) };
			})
		})
	);

	const histogram = recurrenceHistogram(lesson);
	const short = vocab.filter((v) => (histogram[v.english] ?? 0) < plan.minRecurrence).map((v) => v.english);
	if (short.length) throw new Error(`Lesson check failed: not enough practice for ${short.join(', ')}`);

	return { lesson, vocab };
}

/** Saves the kept words for review, builds the lesson and stores it. */
export async function buildTutorLesson(row: TutorLessonRow, selection: number[], variety?: VarietyInfo) {
	const vocab = selectedVocab(row.extraction.items, selection);
	if (vocab.length < MIN_WORDS) throw new Error(`Pick at least ${MIN_WORDS} words to build a lesson.`);
	if (vocab.length > MAX_WORDS) throw new Error(`Pick at most ${MAX_WORDS} words for one lesson.`);
	// A class session uploaded before the student joined has no owner yet; its words are saved when they join.
	if (row.user_id) await saveWords(row.user_id, row.dialect, vocab);

	const { lesson } = await generateTutorLesson(row, selection, variety);
	const storagePath = await saveTutorLesson(row.user_id ?? 'classroom', row.id, lesson);
	return { storagePath, wordCount: vocab.length, stepCount: lesson.steps.length };
}

/**
 * When the selection has more than MAX_WORDS words, splits it into several
 * lessons: this row becomes the first, and the others are stored as new rows
 * that build when the learner opens them. Every kept word goes into the review
 * deck now, so none wait on a lesson that's never opened. Returns this row as
 * it should be built.
 */
export async function splitTutorLesson(row: TutorLessonRow, selection: number[]): Promise<TutorLessonRow> {
	const { items } = row.extraction;
	const userId = row.user_id;
	// Class sessions aren't split: their lesson assignment keeps at most MAX_WORDS words.
	if (row.extraction.parts || !userId) return row;
	const parts = splitSelection(items, selection, TUTOR_LESSON_MODES[lessonMode(row)].wordsPerLesson);
	if (parts.length === 1) return row;

	await saveWords(userId, row.dialect, selectedVocab(items, selection));
	const ids = [row.id, ...parts.slice(1).map(() => uuidv4())];
	const extraction = { ...row.extraction, parts: ids };
	const title = (i: number) => `${row.title} (${i + 1} of ${parts.length})`;
	for (let i = 1; i < parts.length; i++) {
		await insertTutorLesson({
			id: ids[i],
			user_id: userId,
			title: title(i),
			dialect: row.dialect,
			source_text: row.source_text,
			// Scores and the story belong to the note they were made from.
			extraction: { ...extraction, practice: undefined },
			status: 'extracted',
			// The list is newest first: a millisecond older each keeps them in order under part 1.
			created_at: row.created_at - i
		});
		await updateTutorLesson(ids[i], userId, { selection: parts[i] });
	}
	const first = { title: title(0), extraction, selection: parts[0] };
	await updateTutorLesson(row.id, userId, first);
	return { ...row, ...first };
}

/** How many distinct words a selection keeps. */
export function keptWordCount(row: Pick<TutorLessonRow, 'extraction'>, selection: number[]) {
	return orderedVocabIndexes(row.extraction.items, selection).length;
}
