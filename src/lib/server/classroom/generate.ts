/**
 * Practice generated from one class session: new sentences that use its words
 * and grammar, and a short story with questions (written in story.ts).
 */
import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { getDialectName, getDialectSystemInstruction, getLessonFormatRules } from '$lib/data/dialect-rules-v2';
import { buildAi, callGemini } from '$lib/server/lesson-v2-generation';
import { sentenceItemSchema, type SentenceItem } from '$lib/schemas/lesson-v2-schema';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { generateClassStory, type GeneratedStory } from './story';

const TRANSLITERATION_RULE =
	'"transliteration": chat-style Latin letters: 3 = ع, 7 = ح, 2 = ء, gh = غ, kh = خ, sh = ش, doubled vowels for long vowels (aa, ee, oo), no accent marks.';

export interface SessionMaterial {
	dialect: string;
	words: ExtractedItem[];
	concepts: ExtractedItem[];
	sentences: ExtractedItem[];
}

function materialText(m: SessionMaterial) {
	return [
		'Words from the class:',
		...m.words.map((w) => `- ${w.arabic} — ${w.english}`),
		...(m.concepts.length ? ['', 'Grammar from the class:', ...m.concepts.map((c) => `- ${c.english}: ${c.explanation}`)] : []),
		...(m.sentences.length ? ['', 'Sentences from the class:', ...m.sentences.map((s) => `- ${s.arabic} — ${s.english}`)] : [])
	].join('\n');
}

const sentencesSchema = z.object({ sentences: z.array(sentenceItemSchema) });

/** `count` new sentences built only from the session's words and grammar. */
export async function generateSessionSentences(m: SessionMaterial, count: number): Promise<SentenceItem[]> {
	const dialectName = getDialectName(m.dialect);
	const result = await callGemini(
		buildAi(),
		getDialectSystemInstruction(m.dialect),
		`${getLessonFormatRules()}
- ${TRANSLITERATION_RULE}

A learner of ${dialectName} had a class with their tutor. Write ${count} short, natural ${dialectName} sentences for them to practise building and typing.
- Use the class's words. Every sentence uses at least one of them; spread them so most words appear.
- About half the sentences use the class's grammar points.
- Besides the class's words, use only very common words (pronouns, prepositions, basic verbs).
- 4 to 9 words each. Match the difficulty of the class material.
- "english" is the translation.

${materialText(m)}

Return JSON: { "sentences": [ ... ] }`,
		sentencesSchema,
		zodToJsonSchema(sentencesSchema),
		8192
	);
	return fixQafTransliterations(result.sentences.slice(0, count), m.dialect);
}

export type SessionStory = Omit<GeneratedStory, 'wordsUsed' | 'titleArabic'>;

/** A short story using the session's words that fit it, with 4 English comprehension questions. See story.ts. */
export async function generateSessionStory(m: SessionMaterial): Promise<SessionStory> {
	const { title, sentences, questions } = await generateClassStory({ dialect: m.dialect, words: m.words, concepts: m.concepts });
	return { title, sentences, questions };
}
