/**
 * Zod schemas for Gemini API structured outputs
 * These schemas enforce the exact structure we expect from Gemini responses
 * Using Zod for type safety and validation, then converting to JSON Schema for Gemini API
 */

import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

/**
 * Schema for a single sentence/word with Arabic, English, and transliteration
 */
export const textWithTranslationSchema = z.object({
	arabic: z.string(),
	english: z.string(),
	transliteration: z.string()
});

export type TextWithTranslation = z.infer<typeof textWithTranslationSchema>;

/**
 * Schema for word-level alignment (maps each Arabic word to its English and transliteration)
 */
const wordAlignmentSchema = z.object({
	arabic: z.string(),
	english: z.string(),
	transliteration: z.string()
});

/**
 * Schema for a sentence in a story (can include speaker for conversations)
 */
function createSentenceSchema(includeSpeaker: boolean = false) {
	const arabicSchema = z.object({
		text: z.string()
	});

	const arabicTashkeelSchema = z.object({
		text: z.string()
	});

	const englishSchema = z.object({
		text: z.string()
	});

	const transliterationSchema = z.object({
		text: z.string()
	});

	// Word-level alignments are optional for backwards compatibility
	const wordAlignmentsSchema = z.array(wordAlignmentSchema).optional();

	if (includeSpeaker) {
		const speakerSchema = z.object({
			name: z.string()
		});

		return z.object({
			arabic: arabicSchema,
			arabicTashkeel: arabicTashkeelSchema,
			english: englishSchema,
			transliteration: transliterationSchema,
			speaker: speakerSchema,
			wordAlignments: wordAlignmentsSchema
		});
	}

	return z.object({
		arabic: arabicSchema,
		arabicTashkeel: arabicTashkeelSchema,
		english: englishSchema,
		transliteration: transliterationSchema,
		wordAlignments: wordAlignmentsSchema
	});
}

/**
 * Schema for story generation (stories and conversations)
 */
export function createStorySchema(isConversation: boolean = false) {
	const titleSchema = z.object({
		arabic: z.string(),
		english: z.string()
	});

	const descriptionSchema = z.object({
		arabic: z.string(),
		english: z.string()
	});

	// Quiz question schema for story quizzes
	// Options can be in Arabic OR English depending on the question type
	const quizOptionSchema = z.object({
		id: z.string(), // Unique ID for the option
		text: z.string(), // Option text - can be Arabic OR English depending on question type
		isCorrect: z.boolean()
	});

	const quizQuestionSchema = z.object({
		question: z.string(), // Question in English
		options: z.array(quizOptionSchema), // 2-4 options (count enforced via prompt)
		correctAnswerId: z.string(), // ID of the correct option (must match one option's id)
		optionLanguage: z.enum(['arabic', 'english']).optional(), // Language of options: 'arabic' if asking for Arabic translation, 'english' if asking for English meaning
		hint: z.object({
			transliteration: z.string().optional(), // Transliteration of correct answer (if Arabic option)
			arabic: z.string().optional() // Optional Arabic hint
		})
	});

	const schema = z.object({
		title: titleSchema,
		description: descriptionSchema,
		sentences: z.array(createSentenceSchema(isConversation)),
		keyVocab: z.array(textWithTranslationSchema).optional(), // up to ~30 (count enforced via prompt)
		quiz: z.object({
			questions: z.array(quizQuestionSchema) // 3-5 questions (count enforced via prompt)
		}).optional()
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type StorySchema = z.infer<ReturnType<typeof createStorySchema>['zodSchema']>;

/**
 * Schema for sentence generation endpoints
 */
export function createSentencesSchema() {
	const sentenceSchema = textWithTranslationSchema.extend({
		arabicTashkeel: z.string()
	});

	const schema = z.object({
		sentences: z.array(sentenceSchema).min(1)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type SentencesSchema = z.infer<ReturnType<typeof createSentencesSchema>['zodSchema']>;

/**
 * Schema for word generation endpoint
 */
export function createWordsSchema() {
	const schema = z.object({
		words: z.array(textWithTranslationSchema).min(1)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type WordsSchema = z.infer<ReturnType<typeof createWordsSchema>['zodSchema']>;

/**
 * Schema for scenario intro vocab (Learn phase before a guided conversation).
 * Returns key beginner words/phrases plus a few short practice sentences that
 * build on those words. Each item carries a short, friendly teaching line the
 * tutor would say out loud (e.g. "The word for 'my name' is 'ismi'").
 * Kept deliberately flat/simple to avoid Gemini 400s on complex schemas.
 */
export function createScenarioVocabSchema() {
	const learnItem = z.object({
		arabic: z.string(),
		arabicTashkeel: z.string(),
		transliteration: z.string(),
		english: z.string(),
		teachingLine: z.string()
	});

	const schema = z.object({
		vocab: z.array(learnItem),
		sentences: z.array(learnItem)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type ScenarioVocabSchema = z.infer<ReturnType<typeof createScenarioVocabSchema>['zodSchema']>;

/**
 * Schema for tutor chat / translation responses
 */
export function createTranslationResponseSchema() {
	const schema = textWithTranslationSchema;

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type TranslationResponseSchema = z.infer<ReturnType<typeof createTranslationResponseSchema>['zodSchema']>;

/**
 * Tutor chat reply. With `missions`, it also returns the role-play goals the
 * student has completed so far (indexes into the goals list). With
 * `analyzeUser`, it also returns the student's message checked and translated,
 * so one call does what /api/translate-user-message did.
 */
export function createTutorReplySchema(opts: { missions: boolean; analyzeUser: boolean }) {
	const shape: z.ZodRawShape = {
		...textWithTranslationSchema.shape,
		arabicTashkeel: z.string(),
		wordAlignments: z.array(wordAlignmentSchema)
	};
	if (opts.missions) shape.missionsDone = z.array(z.number());
	if (opts.analyzeUser) {
		shape.userMessage = z.object({
			arabic: z.string(),
			english: z.string(),
			transliteration: z.string(),
			feedback: z.string(),
			wordAlignments: z.array(wordAlignmentSchema),
			suggestedSentence: z.object({
				arabic: z.string(),
				transliteration: z.string()
			}).optional()
		});
	}
	const schema = z.object(shape);

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

/**
 * Schema for updating translations (used in generate-words)
 */
export function createTranslationUpdateSchema() {
	const schema = z.object({
		english: z.string(),
		transliteration: z.string()
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type TranslationUpdateSchema = z.infer<ReturnType<typeof createTranslationUpdateSchema>['zodSchema']>;

/**
 * Schema for translate-user-message endpoint (includes feedback)
 */
export function createTranslationWithFeedbackSchema() {
	const schema = z.object({
		arabic: z.string(),
		english: z.string(),
		transliteration: z.string(),
		feedback: z.string(),
		suggestedSentence: z.object({
			arabic: z.string(),
			transliteration: z.string()
		}).optional()
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type TranslationWithFeedbackSchema = z.infer<ReturnType<typeof createTranslationWithFeedbackSchema>['zodSchema']>;

/**
 * Schema for translate-user-message endpoint with word-level alignments for interlinear display
 */
export function createTranslationWithFeedbackAndAlignmentsSchema() {
	const schema = z.object({
		arabic: z.string(),
		english: z.string(),
		transliteration: z.string(),
		feedback: z.string(),
		wordAlignments: z.array(wordAlignmentSchema),
		suggestedSentence: z.object({
			arabic: z.string(),
			transliteration: z.string()
		}).optional()
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type TranslationWithFeedbackAndAlignmentsSchema = z.infer<ReturnType<typeof createTranslationWithFeedbackAndAlignmentsSchema>['zodSchema']>;

/**
 * Schema for YouTube transcript formatting
 */
export function createFormattedVideoSchema() {
	const lineSchema = z.object({
		start: z.string(),
		dur: z.string(),
		arabic: z.object({
			text: z.string()
		}),
		english: z.object({
			text: z.string()
		}),
		transliteration: z.object({
			text: z.string()
		})
	});

	const schema = z.object({
		title: z.object({
			arabic: z.string(),
			english: z.string()
		}),
		description: z.object({
			arabic: z.string(),
			english: z.string()
		}),
		lines: z.array(lineSchema).min(1)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type FormattedVideoSchema = z.infer<ReturnType<typeof createFormattedVideoSchema>['zodSchema']>;

/**
 * Schema for sentence segmentation (simple array of strings)
 */
export function createSentenceSegmentationSchema() {
	const schema = z.object({
		sentences: z.array(z.string()).min(1)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type SentenceSegmentationSchema = z.infer<ReturnType<typeof createSentenceSegmentationSchema>['zodSchema']>;

/**
 * Schema for lesson generation (complex nested structure)
 * Includes review words and sentences for spaced repetition learning
 */
export function createLessonSchema() {
	const titleWithTransliterationSchema = z.object({
		arabic: z.string(),
		english: z.string(),
		transliteration: z.string()
	});

	const explanationSchema = z.object({
		english: z.string()
	});

	const lessonContentSchema = z.object({
		title: titleWithTransliterationSchema,
		phrases: z.array(textWithTranslationSchema),
		explanations: z.array(explanationSchema).optional()
	});

	const exerciseOptionSchema = z.object({
		arabic: z.string(),
		english: z.string(),
		transliteration: z.string(),
		isCorrect: z.boolean()
	});

	const hintSchema = z.object({
		english: z.string(),
		arabic: z.string(),
		transliteration: z.string()
	});

	const exerciseSchema = z.object({
		id: z.string(),
		type: z.enum(["multiple-choice", "fill-in-blank", "matching"]),
		question: z.object({
			english: z.string(),
			arabic: z.string().optional()
		}),
		options: z.array(exerciseOptionSchema).optional(),
		correctAnswer: z.union([z.string(), z.array(z.string())]),
		hint: hintSchema.optional()
	}).refine(
		(data) => {
			// Fill-in-blank and multiple-choice exercises MUST have options
			if ((data.type === "fill-in-blank" || data.type === "multiple-choice") && (!data.options || data.options.length === 0)) {
				return false;
			}
			return true;
		},
		{
			message: "fill-in-blank and multiple-choice exercises must include an options array"
		}
	);

	const subLessonSchema = z.object({
		id: z.string(),
		title: titleWithTransliterationSchema,
		content: lessonContentSchema,
		exercises: z.array(exerciseSchema)
	});

	// Review section schema - words and sentences for spaced repetition
	const reviewSectionSchema = z.object({
		words: z.array(textWithTranslationSchema), // ~10 review words (count enforced via prompt)
		sentences: z.array(textWithTranslationSchema) // ~5 review sentences that include the review words (count enforced via prompt)
	});

	// Grammar rule schema
	const grammarRuleSchema = z.object({
		title: z.string(), // Name of the grammar rule
		arabic: z.string().optional(), // Arabic explanation
		english: z.string(), // English explanation
		examples: z.array(textWithTranslationSchema).optional() // Example sentences/phrases
	});

	// Cultural note schema
	const culturalNoteSchema = z.object({
		title: z.string().optional(), // Title of the cultural note
		arabic: z.string().optional(), // Arabic cultural context
		english: z.string() // English cultural context
	});

	// Pronunciation tip schema
	const pronunciationTipSchema = z.object({
		sound: z.string(), // The Arabic sound/letter
		transliteration: z.string().optional(), // How it's written in transliteration
		description: z.string(), // How to pronounce it
		examples: z.array(z.object({
			arabic: z.string(),
			transliteration: z.string(),
			english: z.string()
		})).optional() // Example words
	});

	// Common mistake schema
	const commonMistakeSchema = z.object({
		mistake: z.string(), // The incorrect usage
		correct: z.string(), // The correct usage
		explanation: z.string(), // Why it's wrong and how to fix it
		examples: z.array(z.object({
			incorrect: textWithTranslationSchema,
			correct: textWithTranslationSchema
		})).optional()
	});

	// Related lesson schema
	const relatedLessonSchema = z.object({
		id: z.string().optional(), // Lesson ID if it exists
		title: z.string(), // Title of related lesson
		reason: z.string().optional() // Why it's related (e.g., "builds on", "prerequisite", "similar topic")
	});

	// Quiz schema - comprehensive quiz at the end of the lesson
	const quizSchema = z.object({
		title: z.string().optional(), // Quiz title
		description: z.string().optional(), // Quiz description
		questions: z.array(exerciseSchema) // 3-10 quiz questions (count enforced via prompt)
	});

	const schema = z.object({
		id: z.string(),
		title: titleWithTransliterationSchema,
		level: z.enum(["beginner", "intermediate", "advanced"]),
		description: z.object({
			arabic: z.string().optional(),
			english: z.string()
		}).optional(),
		learningObjectives: z.array(z.string()).optional(), // What students will learn
		estimatedDuration: z.number().optional(), // Duration in minutes
		prerequisites: z.array(z.string()).optional(), // Required prior knowledge
		subLessons: z.array(subLessonSchema),
		review: reviewSectionSchema, // Review words and sentences
		summary: z.object({
			arabic: z.string().optional(),
			english: z.string()
		}).optional(), // Lesson summary/key takeaways
		keyTakeaways: z.array(z.string()).optional(), // Main points to remember
		grammarFocus: z.array(grammarRuleSchema).optional(), // Specific grammar rules covered
		culturalNotes: z.array(culturalNoteSchema).optional(), // Cultural context related to the lesson
		pronunciationTips: z.array(pronunciationTipSchema).optional(), // Notes for difficult sounds
		commonMistakes: z.array(commonMistakeSchema).optional(), // Errors to avoid
		relatedLessons: z.array(relatedLessonSchema).optional(), // Links to related lessons
		difficultyTags: z.array(z.enum([
			"vocabulary-heavy",
			"grammar-focused",
			"conversation-focused",
			"reading-focused",
			"writing-focused",
			"listening-focused",
			"speaking-focused",
			"beginner-friendly",
			"challenging",
			"interactive"
		])).optional(), // Tags describing lesson characteristics
		audioPractice: z.object({
			hasSpeakingPractice: z.boolean().optional(), // Whether lesson includes speaking practice
			hasListeningPractice: z.boolean().optional(), // Whether lesson includes listening practice
			audioFilesCount: z.number().optional(), // Number of audio files/examples
			notes: z.string().optional() // Additional notes about audio practice
		}).optional(), // Speaking/listening practice indicators
		quiz: quizSchema.optional() // Comprehensive quiz at the end of the lesson
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type LessonSchema = z.infer<ReturnType<typeof createLessonSchema>['zodSchema']>;

/**
 * Schema for dialect comparison
 */
export function createDialectComparisonSchema() {
	const dialectSchema = z.object({
		arabic: z.string(),
		transliteration: z.string()
	});

	const schema = z.object({
		egyptian: dialectSchema,
		darija: dialectSchema,
		levantine: dialectSchema,
		fusha: dialectSchema,
		// Optional: requested only once selectable, or when it is the learner's dialect.
		iraqi: dialectSchema.optional(),
		khaleeji: dialectSchema.optional(),
		saudi: dialectSchema.optional()
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type DialectComparisonSchema = z.infer<ReturnType<typeof createDialectComparisonSchema>['zodSchema']>;

/**
 * Schema for word definition
 */
export function createWordDefinitionSchema() {
	const schema = z.object({
		arabic: z.string().describe('The Arabic word or phrase being defined'),
		transliteration: z.string().describe('Latin character transliteration of the Arabic'),
		definition: z.string().describe('Clear English definition of the word/phrase'),
		root: z.object({
			letters: z.string().describe('Arabic root letters formatted with spaces, e.g. ك ت ب'),
			coreMeaning: z.string().describe('Short English explanation of the root meaning'),
			transliteration: z.string().optional().describe('Optional transliteration of the root letters'),
		}).nullable().describe('Root information only for genuine rooted Arabic words (most verbs, verbal nouns, adjectives). Null for particles, prepositions, pronouns, loanwords, or any word without a clear trilateral/quadriliteral root.'),
		breakdown: z.array(z.object({
			arabic: z.string().describe('The Arabic word'),
			englishLabel: z.string().describe('Short English label for this word (1-3 words)'),
			transliteration: z.string().describe('Transliteration of this word'),
			meaning: z.string().describe('English meaning of this word'),
			context: z.string().optional().describe('Optional usage context')
		})).describe('Word-by-word breakdown for multi-word phrases. Empty array for single words.'),
		contextualMeaning: z.string().describe('How this word/phrase is used in the specific sentence context')
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type WordDefinitionSchema = z.infer<ReturnType<typeof createWordDefinitionSchema>['zodSchema']>;

/**
 * Schema for game sentences (fill-in-the-blank style)
 * Each sentence has a blank word and multiple choice options
 */
export function createGameSentencesSchema() {
	const gameSentenceSchema = z.object({
		// Full sentence in Arabic (with the blank word included)
		arabic: z.string(),
		// Full sentence in English
		english: z.string(),
		// Transliteration of full sentence
		transliteration: z.string(),
		// The word that should be blanked out (in Arabic)
		blankWord: z.string(),
		// English translation of the blank word
		blankWordEnglish: z.string(),
		// Transliteration of the blank word
		blankWordTransliteration: z.string(),
		// 3 wrong options for multiple choice (in Arabic) (count enforced via prompt)
		wrongOptions: z.array(z.string())
	});

	const schema = z.object({
		sentences: z.array(gameSentenceSchema)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type GameSentencesSchema = z.infer<ReturnType<typeof createGameSentencesSchema>['zodSchema']>;

/**
 * Schema for listening comprehension generation
 *
 * The learner hears the whole sentence and picks its meaning, so the options are
 * English and the distractors have to be near misses — each one differing from
 * the true translation along a single axis. `variesBy` names that axis so the
 * feedback can tell the learner which feature they missed.
 *
 * Deliberately loose: no array bounds and `variesBy` is a plain string rather
 * than an enum. A nested array-of-objects carrying an enum is the shape that has
 * previously made Gemini reject `responseJsonSchema` outright, so the count and
 * the allowed axis names are enforced in the prompt and re-checked server-side.
 */
export function createListeningComprehensionSchema() {
	const distractorSchema = z.object({
		// A believable but wrong English reading of the sentence
		english: z.string(),
		// Which single feature this option gets wrong:
		// tense | person | negation | number | vocabulary
		variesBy: z.string()
	});

	const listeningItemSchema = z.object({
		// The sentence that gets spoken aloud
		arabic: z.string(),
		// The correct English meaning
		english: z.string(),
		// Transliteration of the full sentence, revealed after answering
		transliteration: z.string(),
		// 3 near-miss options (count enforced via prompt)
		distractors: z.array(distractorSchema)
	});

	const schema = z.object({
		sentences: z.array(listeningItemSchema)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type ListeningComprehensionSchema = z.infer<
	ReturnType<typeof createListeningComprehensionSchema>['zodSchema']
>;

/**
 * Schema for verb conjugation generation
 * Generates past/present/future conjugations (8 persons × 3 tenses × 2 forms)
 * plus object pronoun suffixes for a single verb
 */
export function createVerbConjugationSchema() {
	const conjugationEntrySchema = z.object({
		person: z.enum(['ana', 'enta', 'enti', 'howa', 'heya', 'ehna', 'entu', 'homma']),
		arabic: z.string(),
		transliteration: z.string(),
		english: z.string()
	});

	const conjugationSetSchema = z.object({
		affirmative: z.array(conjugationEntrySchema).length(8),
		negative: z.array(conjugationEntrySchema).length(8)
	});

	const objectPronounEntrySchema = z.object({
		object: z.enum(['me', 'you_m', 'you_f', 'him_it', 'her_it', 'us', 'you_pl', 'them']),
		suffix: z.string(),
		arabic: z.string(),
		transliteration: z.string(),
		english: z.string()
	});

	const schema = z.object({
		rootLetters: z.string(),
		verbClass: z.enum(['sound', 'hollow', 'defective', 'irregular', 'doubled']),
		notes: z.string(),
		conjugations: z.object({
			past: conjugationSetSchema,
			present: conjugationSetSchema,
			future: conjugationSetSchema
		}),
		objectPronouns: z.array(objectPronounEntrySchema).length(8)
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type VerbConjugationSchema = z.infer<ReturnType<typeof createVerbConjugationSchema>['zodSchema']>;

/**
 * Schema for on-demand verb conjugation exercises (any dialect).
 * Slimmer than createVerbConjugationSchema — no object pronouns — to keep the
 * response schema simple and fast. Returns the full table (3 tenses × 2 forms ×
 * 8 persons); the UI filters down to the user's selected tenses/forms/persons.
 */
export function createConjugationExerciseSchema() {
	const conjugationEntrySchema = z.object({
		person: z.enum(['ana', 'enta', 'enti', 'howa', 'heya', 'ehna', 'entu', 'homma']),
		arabic: z.string(),
		transliteration: z.string(),
		english: z.string()
	});

	const conjugationSetSchema = z.object({
		affirmative: z.array(conjugationEntrySchema),
		negative: z.array(conjugationEntrySchema)
	});

	const schema = z.object({
		verb: z.object({
			arabic: z.string(),
			transliteration: z.string(),
			english: z.string()
		}),
		rootLetters: z.string(),
		verbClass: z.enum(['sound', 'hollow', 'defective', 'irregular', 'doubled']),
		notes: z.string(),
		conjugations: z.object({
			past: conjugationSetSchema,
			present: conjugationSetSchema,
			future: conjugationSetSchema
		})
	});

	return {
		zodSchema: schema,
		jsonSchema: zodToJsonSchema(schema)
	};
}

export type ConjugationExerciseSchema = z.infer<ReturnType<typeof createConjugationExerciseSchema>['zodSchema']>;

/**
 * Schemas for the puzzle games under /learn/game.
 *
 * Kept flat like the listening schema above: no array bounds and no enums, so
 * Gemini never rejects them as too complex. Counts and allowed values are set
 * in the prompt and checked server-side (src/lib/server/games/).
 */
export function createSentenceScrambleSchema() {
	const schema = z.object({
		sentences: z.array(
			z.object({
				arabic: z.string(),
				english: z.string(),
				transliteration: z.string()
			})
		)
	});

	return { zodSchema: schema, jsonSchema: zodToJsonSchema(schema) };
}

export function createOddOneOutSchema() {
	const schema = z.object({
		puzzles: z.array(
			z.object({
				words: z.array(
					z.object({
						arabic: z.string(),
						english: z.string(),
						transliteration: z.string()
					})
				),
				// The exact Arabic of the odd word — models miscount indices.
				oddWord: z.string(),
				pattern: z.string(),
				explanation: z.string(),
				difficulty: z.string()
			})
		)
	});

	return { zodSchema: schema, jsonSchema: zodToJsonSchema(schema) };
}

export function createSpotTheMistakeSchema() {
	const schema = z.object({
		items: z.array(
			z.object({
				incorrect: z.string(),
				wrongWord: z.string(),
				correction: z.string(),
				correct: z.string(),
				english: z.string(),
				transliteration: z.string(),
				errorType: z.string(),
				explanation: z.string()
			})
		)
	});

	return { zodSchema: schema, jsonSchema: zodToJsonSchema(schema) };
}

/** Fill the Gap: flat items, no array bounds (tight bounds make the schema too complex). */
export function createFillTheGapSchema() {
	const schema = z.object({
		items: z.array(
			z.object({
				sentence: z.string(),
				answer: z.string(),
				distractors: z.array(z.string()),
				english: z.string(),
				transliteration: z.string(),
				explanation: z.string()
			})
		)
	});

	return { zodSchema: schema, jsonSchema: zodToJsonSchema(schema) };
}
