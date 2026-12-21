/**
 * After a conversation: what the neighbor will remember about the player
 * (a few short facts), merged into what they already knew. Signed in, it's
 * saved; signed out, the page keeps the result in the browser.
 */
import { neighborhoodAllowed } from '$lib/server/neighborhood/access';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { createGeminiClient } from '$lib/server/gemini-client';
import { generateContentWithRetry } from '$lib/utils/gemini-api-retry';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { CAST, isCharacterId } from '$lib/neighborhood/cast';
import { mergeFacts } from '$lib/neighborhood/memory';
import { ANON_TURNS_COOKIE, NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
import { loadNeighborhood, rememberFacts } from '$lib/server/neighborhood/store';

const factsSchema = z.object({ facts: z.array(z.string()) });
const factsJsonSchema = zodToJsonSchema(factsSchema);

/** Conversations shorter than this have nothing worth remembering. */
const MIN_PLAYER_TURNS = 2;

export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	if (!(await neighborhoodAllowed(locals))) return json({ message: 'Not found' }, { status: 404 });
	const apiKey = env['GEMINI_API_KEY'];
	if (!apiKey) return error(500, { message: 'GEMINI_API_KEY is not configured' });

	const body = await request.json().catch(() => null);
	if (!body || !isCharacterId(body.characterId)) return error(400, { message: 'Unknown neighbor' });
	const character = CAST[body.characterId as keyof typeof CAST];
	const lines: { role: string; content: string }[] = Array.isArray(body.conversation)
		? body.conversation
				.filter((t: unknown) => !!t && typeof (t as { content?: unknown }).content === 'string')
				.slice(-20)
		: [];

	// @ts-expect-error - safeGetSession exists on locals at runtime
	const { user } = await locals.safeGetSession();
	const userId: string | null = user?.id ?? null;

	const stored = userId ? await loadNeighborhood(userId, NEIGHBORHOOD_DIALECT) : null;
	const old = stored?.persisted
		? (stored.memories[character.id] ?? [])
		: mergeFacts([], Array.isArray(body.facts) ? body.facts : []);

	if (lines.filter((l) => l.role === 'user').length < MIN_PLAYER_TURNS) return json({ facts: old });
	// Signed out, only a browser that has actually talked on the street gets a summary.
	if (!userId && !(Number(cookies.get(ANON_TURNS_COOKIE)) > 0)) return json({ facts: old });

	const transcript = lines
		.map((l) => `${l.role === 'user' ? 'Player' : character.name}: ${String(l.content).slice(0, 400)}`)
		.join('\n');

	try {
		const ai = createGeminiClient(apiKey);
		const response = await generateContentWithRetry(ai, {
			model: 'gemini-2.5-flash',
			contents: `This is a conversation in Egyptian Arabic between ${character.name} (${character.role}) and a neighbor who is learning Arabic (the Player).

${transcript}

What ${character.name} already remembers about the Player:
${old.length ? old.map((f) => `- ${f}`).join('\n') : '- nothing'}

Return "facts": up to 5 NEW short facts, in English, that ${character.name} would remember about the Player next time: their name, family, friends, where they're from, what they bought or ordered, what they like, plans they mentioned, promises made. Only things the Player said or agreed to. Write each as a short sentence about the Player ("Their name is Sam.", "Bought bread and white cheese."). Say "they" unless the Player made their gender clear. Don't repeat what's already remembered. Return an empty list if there's nothing new.`,
			config: {
				temperature: 0.2,
				maxOutputTokens: 512,
				thinkingConfig: { thinkingBudget: 0 },
				responseMimeType: 'application/json',
				responseJsonSchema: factsJsonSchema
			}
		});
		const fresh = response.text
			? (parseJsonFromGeminiResponse(response.text, factsSchema) as z.infer<typeof factsSchema>).facts.slice(0, 5)
			: [];
		const facts =
			userId && stored?.persisted
				? await rememberFacts(userId, NEIGHBORHOOD_DIALECT, character.id, old, fresh)
				: mergeFacts(old, fresh);
		return json({ facts });
	} catch (e) {
		console.error('[neighborhood/remember]', e);
		return json({ facts: old });
	}
};
