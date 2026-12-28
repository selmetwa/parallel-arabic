/**
 * A short story from a learner's class words, for class sessions and solo
 * tutor notes. The story has to make sense first: a story that crams in every
 * word turns into nonsense, so the writer is offered a handful of the words,
 * picks only the ones that fit one everyday scene, and plans the plot before
 * writing it. A second call reads it the way a native-speaking editor would;
 * if it finds problems, the story is written again once with them listed.
 */
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { getDialectName, getDialectSystemInstruction, getLessonFormatRules } from '$lib/data/dialect-rules-v2';
import { buildAi, callGemini } from '$lib/server/lesson-v2-generation';
import { sentenceItemSchema } from '$lib/schemas/lesson-v2-schema';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import { wordsIn } from '$lib/classroom/metrics';
import { storyCandidates } from '$lib/helpers/tutor-notes-practice';
import { fixQafTransliterations } from '$lib/utils/qaf-transliteration';

const TRANSLITERATION_RULE =
	'"transliteration": chat-style Latin letters: 3 = ع, 7 = ح, 2 = ء, gh = غ, kh = خ, sh = ش, doubled vowels for long vowels (aa, ee, oo), no accent marks.';

export interface StoryMaterial {
	dialect: string;
	words: ExtractedItem[];
	concepts: ExtractedItem[];
	/** CEFR level, e.g. "A2"; the story is kept simple without one. */
	level?: string | null;
	/** Word keys missed often, offered first. */
	missed?: Set<string>;
}

const questionSchema = z.object({
	question: z.string(),
	options: z.array(z.string()),
	correctIndex: z.number()
});

const draftSchema = z.object({
	plan: z.object({
		setting: z.string(),
		characters: z.string(),
		whatHappens: z.string()
	}),
	wordsChosen: z.array(z.string()),
	title: z.string(),
	titleArabic: z.string(),
	sentences: z.array(sentenceItemSchema),
	questions: z.array(questionSchema)
});

const reviewSchema = z.object({
	makesSense: z.boolean(),
	problems: z.array(z.string())
});

export interface GeneratedStory {
	title: string;
	/** The title in the dialect, for the story reader. */
	titleArabic: string;
	sentences: z.infer<typeof sentenceItemSchema>[];
	questions: z.infer<typeof questionSchema>[];
	/** The class words the story actually uses. */
	wordsUsed: string[];
}

/** The fewest class words a story must use; fewer than this and it's written again. */
export const MIN_STORY_WORDS = 3;

const LEVEL_RULES: Record<string, string> = {
	A1: 'Very simple: present tense mostly, 4 to 7 words per sentence, no idioms.',
	A2: 'Simple: present and past tense, 5 to 8 words per sentence.',
	B1: 'Everyday: a mix of tenses, 6 to 10 words per sentence.',
	B2: 'Natural: varied sentences, 7 to 12 words each.'
};

function levelRule(level: string | null | undefined) {
	const key = (level ?? '').toUpperCase().slice(0, 2);
	return LEVEL_RULES[key] ?? (key.startsWith('C') ? 'Natural, as a native speaker would tell it, up to 14 words per sentence.' : LEVEL_RULES.A2);
}

function writePrompt(m: StoryMaterial, candidates: ExtractedItem[], feedback: string[]) {
	const dialectName = getDialectName(m.dialect);
	const fewest = Math.min(MIN_STORY_WORDS, candidates.length);
	return `${getLessonFormatRules()}
- ${TRANSLITERATION_RULE}

A learner of ${dialectName} had a class with their tutor. Write a short story in ${dialectName} for them to read: 6 to 10 sentences, one sentence per item in "sentences".

THE STORY MUST MAKE SENSE. This matters more than anything else.
- First decide the story in "plan" (in English): one everyday setting, one or two characters with names, and what happens from start to end: someone wants something, something gets in the way or changes, and it ends.
- Then pick the words. From the class words below, choose ONLY the ones that fit this one scene naturally: usually 4 to 8, at least ${fewest}. Put them in "wordsChosen" exactly as written below.
- Leave out every word that doesn't fit. Never bend a word's meaning to squeeze it in, never list words, and never add a sentence just to use a word. A clear story with 5 of the words is far better than a strange one with 12.
- Each sentence follows from the one before. Someone reading only the Arabic should be able to retell the story.
- Use each chosen word with the meaning given below.
- Besides the chosen words, use only common everyday words a learner would know.
- Level: ${levelRule(m.level)}
- Write it the way people really speak ${dialectName}, not translated English.
- "english" is a natural translation of the sentence.
- "title": a short English title. "titleArabic": the same title in .
- "questions": 4 multiple-choice questions in English about what happens in the story (not about single words). Each has 4 short English "options"; "correctIndex" is the 0-based index of the right one. Each answer must be clear from the story. Vary which index is correct.
${
	feedback.length
		? `\nAn editor read your last version and found these problems. Write a new story that has none of them:\n${feedback.map((f) => `- ${f}`).join('\n')}\n`
		: ''
}
Class words to choose from:
${candidates.map((w) => `- ${w.arabic} — ${w.english}`).join('\n')}
${m.concepts.length ? `\nGrammar from the class (use where it fits naturally; it's fine to skip):\n${m.concepts.map((c) => `- ${c.english}`).join('\n')}` : ''}

Return JSON: { "plan": { "setting", "characters", "whatHappens" }, "wordsChosen": [...], "title": "...", "titleArabic": "...", "sentences": [ ... ], "questions": [ ... ] }`;
}

function reviewPrompt(dialect: string, story: z.infer<typeof draftSchema>, candidates: ExtractedItem[]) {
	const dialectName = getDialectName(dialect);
	const meanings = candidates
		.filter((w) => story.wordsChosen.includes(w.arabic))
		.map((w) => `- ${w.arabic} — ${w.english}`)
		.join('\n');
	return `You are a native ${dialectName} speaker editing a short story written for learners. Read it closely and be strict.

Mark "makesSense": false if ANY of these is true, and list each problem in "problems" (short, in English, saying which sentence):
- The story doesn't make sense as a whole, or a sentence doesn't follow from the one before.
- A sentence is something no native speaker would say, or is not ${dialectName}.
- A class word is used with a meaning other than the one given, or is forced in where it doesn't belong.
- An English translation doesn't match its Arabic.
- A question can't be answered from the story, or its marked answer is wrong.

If the story is fine, return "makesSense": true and an empty "problems".

Class words and the meaning each should have:
${meanings || '(none)'}

Story:
${story.sentences.map((s, i) => `${i + 1}. ${s.arabic} — ${s.english}`).join('\n')}

Questions:
${story.questions.map((q) => `- ${q.question} [${q.options.map((o, i) => (i === q.correctIndex ? `*${o}*` : o)).join(' / ')}]`).join('\n')}

Return JSON: { "makesSense": boolean, "problems": [ ... ] }`;
}

function usable(story: z.infer<typeof draftSchema>) {
	const questions = story.questions.filter(
		(q) =>
			q.options.length >= 2 &&
			Number.isInteger(q.correctIndex) &&
			q.correctIndex >= 0 &&
			q.correctIndex < q.options.length
	);
	return { ...story, questions };
}

/** A short story with 4 comprehension questions, using the class words that fit it. */
export async function generateClassStory(m: StoryMaterial): Promise<GeneratedStory> {
	const candidates = storyCandidates(m.words, m.missed);
	if (!candidates.length) throw new Error('There are no words to write a story with.');
	const fewest = Math.min(MIN_STORY_WORDS, candidates.length);
	const vocab = candidates.map((w) => w.arabic);
	const ai = buildAi();
	const system = getDialectSystemInstruction(m.dialect);

	let feedback: string[] = [];
	for (let attempt = 0; attempt < 2; attempt++) {
		const draft = usable(
			await callGemini(ai, system, writePrompt(m, candidates, feedback), draftSchema, zodToJsonSchema(draftSchema), 12288)
		);
		const wordsUsed = wordsIn(draft.sentences.map((s) => s.arabic).join(' '), vocab);

		const problems: string[] = [];
		if (draft.sentences.length < 4) problems.push('The story is too short; write 6 to 10 sentences.');
		if (draft.questions.length < 2) problems.push('Write 4 questions about what happens.');
		if (wordsUsed.length < fewest) problems.push(`Use at least ${fewest} of the class words, where they fit naturally.`);

		if (!problems.length) {
			const review = await callGemini(
				ai,
				system,
				reviewPrompt(m.dialect, draft, candidates),
				reviewSchema,
				zodToJsonSchema(reviewSchema),
				2048
			).catch((e) => {
				// The editor is a safeguard; if it can't be reached, keep a story that passed the checks above.
				console.warn('[class-story] review failed:', e);
				return { makesSense: true, problems: [] };
			});
			if (review.makesSense) {
				return {
					title: draft.title,
					titleArabic: draft.titleArabic,
					// Egyptian and Levantine say ق as a glottal stop: write it 2, not q.
					sentences: fixQafTransliterations(draft.sentences, m.dialect),
					questions: draft.questions,
					wordsUsed
				};
			}
			problems.push(...review.problems.slice(0, 8));
		}
		console.warn(`[class-story] attempt ${attempt + 1} rejected:`, problems);
		feedback = problems.length ? problems : ['The story did not make sense.'];
	}
	throw new Error("We couldn't write a story that reads well with these words. Try again.");
}
