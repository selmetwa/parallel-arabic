import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createGeminiClient } from '$lib/server/gemini-client';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { RequestHandler } from './$types';
import { isDialect } from '$lib/constants/dialects';
import { getDialectName } from '$lib/data/dialect-rules-v2';
import { consumeRateLimit, getCached, setCached } from '$lib/server/redis';
import { generateContentWithRetry } from '$lib/utils/gemini-api-retry';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { tashkeelKey } from '$lib/utils/lesson-tashkeel';
import { transplantTashkeel } from '$lib/utils/tashkeel-from-translit';
import { TASHKEEL_MAX_CHARS, TASHKEEL_MAX_TEXTS } from '$lib/constants/tashkeel';

/**
 * Adds tashkeel to Arabic the app shows without it (saved words, tutor
 * replies, game words) when the transliteration can't supply the vowels.
 * Results are cached per dialect and text, so each phrase is generated once.
 * Open to signed-out visitors (games, comparison pages), capped per IP.
 */

const resultSchema = z.object({ vowelled: z.array(z.string()) });
const resultJsonSchema = zodToJsonSchema(resultSchema);

const inputSchema = z.object({
	dialect: z.string().refine(isDialect),
	texts: z
		.array(
			z.object({
				arabic: z.string().min(1).max(TASHKEEL_MAX_CHARS),
				transliteration: z.string().max(TASHKEEL_MAX_CHARS * 2).optional()
			})
		)
		.min(1)
		.max(TASHKEEL_MAX_TEXTS)
});

const CACHE_SECONDS = 60 * 60 * 24 * 180;
const IP_LIMIT = 200;
const IP_WINDOW_SECONDS = 3600;

const cacheKey = (dialect: string, plain: string) => `tashkeel:v1:${dialect}:${plain}`;

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const parsed = inputSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: 'Invalid request' }, { status: 400 });
	const { dialect } = parsed.data;

	const { allowed } = await consumeRateLimit(`tashkeel:ip:${getClientAddress()}`, IP_LIMIT, IP_WINDOW_SECONDS);
	if (!allowed) return json({ error: 'Too many requests' }, { status: 429 });

	// One entry per distinct text, keyed by its letters alone.
	const texts = new Map<string, { arabic: string; transliteration?: string }>();
	for (const t of parsed.data.texts) {
		const plain = tashkeelKey(t.arabic);
		if (/[\u0621-\u064A]/.test(plain)) texts.set(plain, t);
	}

	const result: Record<string, string> = {};
	const missing: string[] = [];
	await Promise.all(
		[...texts.keys()].map(async (plain) => {
			const hit = await getCached<string>(cacheKey(dialect, plain));
			if (hit) result[plain] = hit;
			else missing.push(plain);
		})
	);

	const apiKey = env['GEMINI_API_KEY'];
	if (missing.length && apiKey) {
		const name = getDialectName(dialect);
		const lines = missing.map((plain, i) => {
			const tr = texts.get(plain)!.transliteration;
			return `${i + 1}. ${plain}${tr ? `  (pronounced: ${tr})` : ''}`;
		});
		const prompt = [
			`Add full tashkeel to each ${name} phrase below, exactly as a native speaker of ${name} pronounces it: every letter gets its fatha, kasra, damma or sukun, and shadda where a letter is doubled.`,
			`Where a pronunciation is given, follow it.`,
			...(dialect === 'fusha'
				? []
				: [`This is colloquial speech, not Modern Standard Arabic: no case endings, and words end the way they are said (usually with sukun).`]),
			`Do not add, remove, reorder or replace any letter, space or punctuation mark. Only add the marks.`,
			`Return "vowelled" with one entry per phrase, in the same order.`,
			``,
			...lines
		].join('\n');

		try {
			const ai = createGeminiClient(apiKey);
			const response = await generateContentWithRetry(ai, {
				model: 'gemini-2.5-flash',
				contents: prompt,
				config: {
					temperature: 0,
					responseMimeType: 'application/json',
					responseJsonSchema: resultJsonSchema
				}
			});
			const { vowelled } = parseJsonFromGeminiResponse(response.text || '{}', resultSchema);
			await Promise.all(
				missing.map(async (plain, i) => {
					// Keep the text exactly as written and take only the marks: the model
					// sometimes "fixes" spelling (ي→ى) or adds a full stop.
					// A word-initial bare alef (hamzat al-wasl, as in ال) is left unmarked.
					const out = vowelled[i]
						? transplantTashkeel(plain, vowelled[i])?.replace(/(^|[\s\u060C\u061F(])\u0627[\u064B-\u0652]+/g, '$1\u0627') ?? null
						: null;
					if (!out || !/[\u064B-\u0652]/.test(out)) return;
					result[plain] = out;
					await setCached(cacheKey(dialect, plain), out, CACHE_SECONDS);
				})
			);
		} catch (e) {
			console.error('Error adding tashkeel:', e);
		}
	}

	return json({ vowelled: result });
};
