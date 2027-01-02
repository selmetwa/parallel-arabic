import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { supabase } from '$lib/supabaseClient';
import { createGeminiClient } from '$lib/server/gemini-client';
import { generateContentWithRetry } from '$lib/utils/gemini-api-retry';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { fixQafPair, fixQafTransliterations, hasGlottalQaf } from '$lib/utils/qaf-transliteration';
import { getDialectName, getDialectSystemInstruction } from '$lib/data/dialect-rules-v2';
import type { DiaryCorrections, DiaryEntry } from '$lib/constants/diary';

type Row = {
	day_key: string;
	dialect: string;
	prompt: string | null;
	body: string;
	corrections: DiaryCorrections | null;
	check_count: number;
};

const COLUMNS = 'day_key, dialect, prompt, body, corrections, check_count';

function toEntry(r: Row): DiaryEntry {
	return {
		dayKey: r.day_key,
		dialect: r.dialect,
		prompt: r.prompt,
		body: r.body,
		corrections: r.corrections,
		checkCount: r.check_count
	};
}

/** The learner's entries, newest day first. */
export async function listDiaryEntries(userId: string, limit = 60): Promise<DiaryEntry[]> {
	const { data, error } = await supabase
		.from('diary_entry')
		.select(COLUMNS)
		.eq('user_id', userId)
		.order('day_key', { ascending: false })
		.limit(limit);
	if (error) {
		console.error('Error listing diary entries:', error.message);
		return [];
	}
	return (data as Row[]).map(toEntry);
}

export async function getDiaryEntry(userId: string, dayKey: string): Promise<DiaryEntry | null> {
	const { data, error } = await supabase
		.from('diary_entry')
		.select(COLUMNS)
		.eq('user_id', userId)
		.eq('day_key', dayKey)
		.maybeSingle();
	if (error) throw new Error(error.message);
	return data ? toEntry(data as Row) : null;
}

/** Writes the day's entry: inserts it on the first check, updates it after. */
export async function saveDiaryEntry(userId: string, entry: DiaryEntry, isNew: boolean): Promise<void> {
	const now = Date.now();
	const fields = {
		dialect: entry.dialect,
		prompt: entry.prompt,
		body: entry.body,
		corrections: entry.corrections,
		check_count: entry.checkCount,
		updated_at: now
	};
	const { error } = isNew
		? await supabase.from('diary_entry').insert({
				id: `${userId}:${entry.dayKey}`,
				user_id: userId,
				day_key: entry.dayKey,
				created_at: now,
				...fields
			})
		: await supabase.from('diary_entry').update(fields).eq('user_id', userId).eq('day_key', entry.dayKey);
	if (error) throw new Error(error.message);
}

// Two arrays of flat objects, no bounds: keeps the schema well inside Gemini's state limit.
const correctionsSchema = z.object({
	sentences: z.array(
		z.object({
			original: z.string(),
			corrected: z.string(),
			transliteration: z.string(),
			english: z.string(),
			natural: z.string(),
			explanation: z.string()
		})
	),
	newWords: z.array(z.object({ arabic: z.string(), transliteration: z.string(), english: z.string() }))
});
const correctionsJsonSchema = zodToJsonSchema(correctionsSchema);

/** Corrects a diary entry into the dialect, sentence by sentence. */
export async function correctDiaryEntry(
	apiKey: string,
	body: string,
	dialect: string,
	prompt: string | null
): Promise<DiaryCorrections> {
	const name = getDialectName(dialect);
	const instructions = [
		`A learner of ${name} wrote this diary entry${prompt ? ` answering the prompt "${prompt}"` : ''}.`,
		`They write in Arabic script and put any word they don't know in Arabic yet in English (or Latin transliteration) inside [square brackets], e.g. "رحت [the market] واشتريت [tomatoes]".`,
		`Split it into sentences and, for each one, return:`,
		`- original: the learner's sentence exactly as written, keeping any [brackets].`,
		`- corrected: the sentence fixed into correct, everyday spoken ${name}, in Arabic script without tashkeel. Keep their meaning and as much of their wording as is correct. Every bracketed word, and anything else in English or transliteration, becomes ${name} in Arabic script, with no brackets left. If they wrote Modern Standard Arabic, give the ${name} version${dialect === 'fusha' ? '' : ' a native speaker would actually say'}.`,
		`- transliteration: the corrected sentence in Latin letters, using 3 for ع, 7 for ح, 2 for a glottal stop, kh for خ, gh for غ and sh for ش.`,
		`- english: what the corrected sentence means.`,
		`- natural: if a native speaker would more naturally say it another way, that version in Arabic script; otherwise an empty string.`,
		`- explanation: one or two short, friendly sentences in English on what was changed and why (for example "بيت is masculine, so the adjective is كبير not كبيرة"). For bracketed words, just say how to say them (for example "the market is السوق"). Empty string if nothing was changed.`,
		``,
		`Also return newWords: up to 8 useful ${name} words from the corrections that the learner did not write correctly themselves. Every bracketed word comes first, then words they misspelled or got wrong. Each with arabic, transliteration and english. Skip very basic words like و or في.`,
		``,
		`Diary entry:`,
		body
	].join('\n');

	const ai = createGeminiClient(apiKey);
	const response = await generateContentWithRetry(ai, {
		model: 'gemini-2.5-flash',
		contents: instructions,
		config: {
			systemInstruction: getDialectSystemInstruction(dialect),
			temperature: 0.3,
			responseMimeType: 'application/json',
			responseJsonSchema: correctionsJsonSchema
		}
	});
	const parsed = parseJsonFromGeminiResponse(response.text || '{}', correctionsSchema);
	return {
		// fixQafTransliterations only knows `arabic` keys, so sentences are fixed pair by pair.
		sentences: hasGlottalQaf(dialect)
			? parsed.sentences.map((s) => ({ ...s, transliteration: fixQafPair(s.corrected, s.transliteration) }))
			: parsed.sentences,
		newWords: fixQafTransliterations(parsed.newWords.slice(0, 8), dialect)
	};
}
