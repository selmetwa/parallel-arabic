import { z } from 'zod';

/** One recorded clip: `clip` is the mp3's name in static/audio/guided and the `guided-audio` bucket. */
export const segSchema = z.object({ clip: z.string(), text: z.string(), lang: z.enum(['en', 'ar']) });

export const phraseSchema = z.object({
	arabic: z.string(),
	arabicTashkeel: z.string(),
	transliteration: z.string(),
	english: z.string()
});

export const askSchema = z.object({
	/** Arabic: say the phrase. English: say what it means. */
	kind: z.enum(['arabic', 'english']),
	phrase: phraseSchema,
	/** Arabic: accepted answers, the phrase first. English: words that count as right. */
	accept: z.array(z.string()).min(1),
	/** Asked from memory: the Arabic stays hidden until the first miss. */
	recall: z.boolean(),
	/** Read aloud: only the Arabic shows until they've had a go. */
	read: z.boolean().optional(),
	normal: segSchema,
	slow: segSchema,
	meaning: segSchema,
	/** One clip per word of the phrase; empty for one-word phrases. */
	words: z.array(segSchema),
	/** The tip for a first miss. */
	help: z.array(segSchema)
});

export const beatSchema = z.object({
	say: z.array(segSchema),
	/** The scene partner's name when they are the one talking. */
	who: z.string().optional(),
	phrase: phraseSchema.optional(),
	note: z.object({ letter: z.string(), text: z.string() }).optional(),
	/** The letter being taught, shown large with its joined shapes. */
	letter: z.object({ glyph: z.string(), forms: z.array(z.object({ label: z.string(), glyph: z.string() })) }).optional(),
	ask: askSchema.optional()
});

export const roleplaySchema = z.object({
	situation: z.string(),
	studentRole: z.string(),
	otherRole: z.string(),
	partner: z.string(),
	partnerGender: z.enum(['f', 'm']),
	goalEnglish: z.string(),
	missions: z.array(z.object({ text: z.string(), phrase: phraseSchema, hint: segSchema })).min(1)
});

/** A section of a guided lesson; one step of the lesson. */
export const guidedStepSchema = z.object({
	type: z.literal('guided'),
	title: z.string(),
	beats: z.array(beatSchema),
	/** Starts by going back over what they missed. A role-play section always does. */
	review: z.boolean().optional(),
	roleplay: roleplaySchema.optional()
});

export const guidedScriptSchema = z.object({
	topicId: z.string(),
	dialect: z.string(),
	steps: z.array(guidedStepSchema).min(1)
});

export type Seg = z.infer<typeof segSchema>;
export type Phrase = z.infer<typeof phraseSchema>;
export type Ask = z.infer<typeof askSchema>;
export type Beat = z.infer<typeof beatSchema>;
export type Roleplay = z.infer<typeof roleplaySchema>;
export type GuidedStep = z.infer<typeof guidedStepSchema>;
export type GuidedScript = z.infer<typeof guidedScriptSchema>;
