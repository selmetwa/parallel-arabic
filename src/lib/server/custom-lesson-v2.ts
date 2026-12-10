/**
 * Custom lessons (/lessons/custom) in the same V2 format as the structured curriculum:
 * vocab first, then the practice pool, reading passages and tutor scenario in parallel,
 * assembled by assembleLessonV2 and played in LessonPlayerV2.
 */
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { VarietyInfo } from '$lib/constants/varieties';
import { getDialectName, getDialectSystemInstruction, getLessonFormatRules } from '$lib/data/dialect-rules-v2';
import { generatedLessonV2Schema, vocabItemSchema, type GeneratedLessonV2, type VocabItem } from '$lib/schemas/lesson-v2-schema';
import { assembleLessonV2 } from '$lib/server/assemble-lesson-v2';
import {
	buildAi,
	callGemini,
	generatePassages,
	generatePool,
	generateScenario,
	type GenerationContext
} from '$lib/server/lesson-v2-generation';

export type CustomLevel = 'beginner' | 'intermediate' | 'advanced';

const CEFR: Record<CustomLevel, string> = { beginner: 'A1', intermediate: 'B1', advanced: 'B2' };

const READING: Record<CustomLevel, { count: number; spec: string }> = {
	beginner: { count: 2, spec: '3 to 4 VERY short and simple sentences (about 4-7 words each), using only the most basic everyday vocabulary' },
	intermediate: { count: 2, spec: 'a short paragraph of 5 to 7 sentences' },
	advanced: { count: 2, spec: 'a paragraph of 6 to 8 sentences with some richer vocabulary' }
};

/** The "lesson length" choice in the create form, as a number of words. */
export const WORDS_BY_LENGTH: Record<number, number> = { 2: 8, 3: 12, 4: 15, 5: 20 };
const MAX_WORDS = 20;
const TARGET_PER_WORD = 6;

export interface CustomLessonRequest {
	lessonId: string;
	topic: string;
	dialect: string;
	level: CustomLevel;
	/** Grammar focus areas from the form, e.g. "past tense". */
	focusAreas: string[];
	/** Words the learner asked for: free text, or their review words. */
	requiredWords: string[];
	wordCount: number;
	variety?: VarietyInfo;
}

const vocabResponseSchema = z.object({ title: z.string(), vocab: z.array(vocabItemSchema) });

export async function generateCustomLesson(req: CustomLessonRequest): Promise<{ lesson: GeneratedLessonV2; vocab: VocabItem[] }> {
	const ai = buildAi();
	const rules = getLessonFormatRules();
	const system = getDialectSystemInstruction(req.dialect, req.variety);
	const dialectName = getDialectName(req.dialect);
	const cefr = CEFR[req.level] ?? 'A1';
	const required = req.requiredWords.slice(0, MAX_WORDS);
	const wordCount = Math.min(MAX_WORDS, Math.max(req.wordCount, required.length));
	const focus = req.focusAreas.length ? `Grammar to practise: ${req.focusAreas.join(', ')}.` : '';

	const vocabResp = await callGemini(
		ai,
		system,
		`${rules}

You are a professional ${dialectName} curriculum designer building a ${cefr} lesson a learner asked for.
Lesson topic: "${req.topic || 'everyday words'}"
${focus}
${
	required.length
		? `The learner wants these words in the lesson. Include every one (translate English ones into everyday ${dialectName}; keep Arabic ones as written):\n${required.join('\n')}`
		: ''
}

Produce exactly ${wordCount} of the MOST useful vocabulary words/phrases for this lesson, appropriate for ${cefr}${
			req.focusAreas.length ? ', with words that suit the grammar above (e.g. verbs for verb tenses)' : ''
		}.
Each item is a single word or a short fixed phrase (at most 3 words), never a full sentence: the grammar is practised later in sentences built from these words. Verbs go in their base form.
For each: arabic (clean), arabicTashkeel (with diacritics), english, transliteration, partOfSpeech, gender (only if meaningful), and wordAlignments (one entry per word).
"title": a short English lesson title (2 to 5 words).
Return JSON: { "title": "...", "vocab": [ ... ] }`,
		vocabResponseSchema,
		zodToJsonSchema(vocabResponseSchema),
		16384
	);

	const vocab = vocabResp.vocab.slice(0, MAX_WORDS);
	if (vocab.length < 4) throw new Error('Could not come up with enough words for this lesson. Try a different topic.');
	const title = vocabResp.title.trim() || req.topic.trim() || 'My lesson';

	const ctx: GenerationContext = {
		ai,
		system,
		rules,
		dialectName,
		lessonLabel: `"${title}" (${cefr})`,
		difficulty: `${cefr}-appropriate`,
		levelPhrase: `at the ${cefr} level`,
		vocab
	};

	// A sentence practises ~2 words, so each batch of 12 covers ~24 word uses; two spare batches.
	const maxBatches = Math.min(9, Math.ceil((vocab.length * TARGET_PER_WORD) / 24) + 2);
	const reading = READING[req.level] ?? READING.beginner;
	const [pool, passages, scenario] = await Promise.all([
		generatePool(ctx, {
			targetPerWord: TARGET_PER_WORD,
			batchSize: 12,
			maxBatches,
			extraInstructions: focus ? [`Many sentences should practise this grammar: ${req.focusAreas.join(', ')}.`] : []
		}),
		generatePassages(ctx, reading.count, reading.spec),
		generateScenario(ctx)
	]);
	if (pool.length < 10) throw new Error('Could not write enough practice sentences. Try again.');

	const lesson = generatedLessonV2Schema.parse(
		assembleLessonV2({
			topicId: `custom-${req.lessonId}`,
			title,
			dialect: req.dialect,
			level: cefr,
			objectives: req.focusAreas.map((f) => `Practise ${f}`),
			vocab,
			pool,
			passages,
			scenario
		})
	);
	return { lesson, vocab };
}
