/**
 * One turn of a conversation: the character's reply (Arabic, English,
 * transliteration, spoken audio), three replies the player can tap, and the
 * scene's goals after it. Either a story scene (`chapterId` + `scene`, which
 * must be the scene the player is in) or just dropping by someone already met.
 * Signed in, progress and memory live in the database; signed out, the page
 * keeps them and sends them along.
 */
import { neighborhoodAllowed } from '$lib/server/neighborhood/access';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { createGeminiClient } from '$lib/server/gemini-client';
import { generateContentWithRetry, GeminiApiError } from '$lib/utils/gemini-api-retry';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { getDialectSystemInstruction } from '$lib/data/dialect-rules-v2';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription';
import { getUserProfile } from '$lib/utils/tutor-memory';
import { normalizeCefrLevel } from '$lib/server/tutor-level';
import { synthesizeSpeech } from '$lib/server/tts';
import { spellForSpeech } from '$lib/utils/speech-spelling';
import { CAST, isCharacterId } from '$lib/neighborhood/cast';
import { beatDone, currentTalk, getChapter, markGoals, metCharacters, parseWorld } from '$lib/neighborhood/chapters';
import { getLifeline } from '$lib/neighborhood/lifelines';
import type { TalkScene } from '$lib/neighborhood/story/types';
import { mergeFacts } from '$lib/neighborhood/memory';
import { characterPrompt, cleanMissions } from '$lib/server/neighborhood/prompt';
import { loadNeighborhood, saveTurn } from '$lib/server/neighborhood/store';
import {
	ANON_TURNS,
	ANON_TURNS_COOKIE,
	FREE_TURNS_PER_DAY,
	NEIGHBORHOOD_DIALECT
} from '$lib/neighborhood/limits';

const MAX_HISTORY = 16;
const MAX_LINE = 400;

const translit = z
	.string()
	.describe('All lowercase. 3=ع 7=ح 2=ء and ق 5=خ gh=غ sh=ش, "el-" for the article. No apostrophes or capitals. e.g. "ahlan, el-sha2a 7elwa?"');
const lineSchema = z.object({ arabic: z.string(), transliteration: translit, english: z.string() });
const replySchema = z.object({
	arabic: z.string(),
	english: z.string(),
	transliteration: translit,
	missionsDone: z.array(z.number()).optional(),
	suggestions: z.array(lineSchema)
});
const replyJsonSchema = zodToJsonSchema(replySchema);

type Turn = { role: 'user' | 'assistant'; content: string };

function cleanHistory(raw: unknown): Turn[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter(
			(t): t is Turn =>
				!!t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string'
		)
		.slice(-MAX_HISTORY)
		.map((t) => ({ role: t.role, content: t.content.slice(0, MAX_LINE) }));
}

export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	if (!(await neighborhoodAllowed(locals))) return json({ message: 'Not found' }, { status: 404 });
	const apiKey = env['GEMINI_API_KEY'];
	if (!apiKey) return error(500, { message: 'GEMINI_API_KEY is not configured' });

	const body = await request.json().catch(() => null);
	if (!body || !isCharacterId(body.characterId)) return error(400, { message: 'Unknown neighbor' });
	const character = CAST[body.characterId as keyof typeof CAST];
	const history = cleanHistory(body.conversation);
	const message = typeof body.message === 'string' ? body.message.trim().slice(0, MAX_LINE) : '';
	const dialect = NEIGHBORHOOD_DIALECT;

	// @ts-expect-error - safeGetSession exists on locals at runtime
	const { user } = await locals.safeGetSession();
	const userId: string | null = user?.id ?? null;

	let world;
	let facts: string[];
	let turnsToday = 0;
	let subscribed = false;
	let level = normalizeCefrLevel(typeof body.level === 'string' ? body.level : null);
	let playerName: string | null = null;
	let anonTurns = 0;

	if (userId) {
		const [stored, isSubscribed, profile] = await Promise.all([
			loadNeighborhood(userId, dialect),
			getUserHasActiveSubscription(userId),
			getUserProfile(userId)
		]);
		// Until the tables exist, the page holds the world and memories and sends them.
		world = stored.persisted ? stored.world : parseWorld(body.world);
		facts = stored.persisted
			? (stored.memories[character.id] ?? [])
			: mergeFacts([], Array.isArray(body.facts) ? body.facts : []);
		turnsToday = stored.turnsToday;
		subscribed = isSubscribed;
		if (!body.level && profile?.proficiency_level) level = normalizeCefrLevel(profile.proficiency_level);
		if (profile?.name && !/\d/.test(profile.name)) playerName = profile.name.split(' ')[0];
		if (!subscribed && turnsToday >= FREE_TURNS_PER_DAY) {
			return json({ limit: 'daily' }, { status: 429 });
		}
	} else {
		world = parseWorld(body.world);
		facts = mergeFacts([], Array.isArray(body.facts) ? body.facts : []);
		anonTurns = Number(cookies.get(ANON_TURNS_COOKIE)) || 0;
		if (anonTurns >= ANON_TURNS) return json({ limit: 'signup' }, { status: 429 });
	}

	// A story scene has to be the one the player is in; otherwise it's a visit to someone met.
	let scene: TalkScene | undefined;
	const chapter = getChapter(body.chapterId);
	const sceneIndex = Number(body.beat);
	if (body.chapterId) {
		const now = currentTalk(world);
		if (
			!chapter ||
			world.story.chapter !== chapter.id ||
			world.story.beat !== sceneIndex ||
			!now ||
			now.characterId !== character.id
		) {
			return json({ message: 'That scene is not open.', world }, { status: 409 });
		}
		scene = now;
		level = chapter.level;
	} else if (!metCharacters(world).includes(character.id)) {
		return json({ message: `You haven't met ${character.name} yet.` }, { status: 409 });
	}
	const lifeline = getLifeline(body.lifeline);
	const done = scene ? (world.goals[`${chapter!.id}:${sceneIndex}`] ?? []) : [];
	const systemPrompt = characterPrompt({
		character,
		level,
		facts,
		events: world.events,
		scene,
		done,
		lifeline,
		playerName,
		gender: world.gender
	});

	const transcript = history
		.map((t) => `${t.role === 'user' ? 'Player' : character.name}: ${t.content}`)
		.join('\n');
	const latest = message
		? `Player: ${message}`
		: 'The player has just walked up to you. Start the conversation with one short line.';
	const contents = `${systemPrompt}\n\n${transcript ? `Conversation so far:\n${transcript}\n\n` : ''}${latest}\n\n${character.name}:`;

	let reply: z.infer<typeof replySchema>;
	try {
		const ai = createGeminiClient(apiKey);
		const response = await generateContentWithRetry(ai, {
			model: 'gemini-2.5-flash',
			contents,
			config: {
				systemInstruction: getDialectSystemInstruction(dialect),
				temperature: 0.8,
				maxOutputTokens: 2048,
				thinkingConfig: { thinkingBudget: 0 },
				responseMimeType: 'application/json',
				responseJsonSchema: replyJsonSchema
			}
		});
		if (!response.text) throw new Error('No response');
		reply = parseJsonFromGeminiResponse(response.text, replySchema) as z.infer<typeof replySchema>;
		if (!reply.arabic || !reply.english) throw new Error('Incomplete reply');
	} catch (e) {
		console.error('[neighborhood/talk]', e);
		if (e instanceof GeminiApiError && e.is503) {
			return error(503, { message: `${character.name} didn't catch that. Try again in a moment.` });
		}
		return error(500, { message: `${character.name} didn't catch that. Try again.` });
	}

	const wasDone = scene ? beatDone(world, chapter!.id, sceneIndex) : false;
	if (scene && message && !lifeline) {
		world = markGoals(world, chapter!.id, sceneIndex, cleanMissions(reply.missionsDone, scene.goals.length));
	}
	const finished = scene ? !wasDone && beatDone(world, chapter!.id, sceneIndex) : false;

	// Count only the player's turns, not the neighbor's opening line.
	if (message) {
		if (userId) {
			turnsToday += 1;
			saveTurn(userId, dialect, world, turnsToday).catch(() => {});
		} else {
			anonTurns += 1;
			cookies.set(ANON_TURNS_COOKIE, String(anonTurns), {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: true,
				maxAge: 60 * 60 * 24 * 30
			});
		}
	}

	// The voice comes with the reply, so this endpoint can't be used to speak anything else.
	let audio: string | null = null;
	try {
		const { audio: mp3 } = await synthesizeSpeech({
			text: spellForSpeech(reply.arabic.replace(/[؟?]/g, ''), dialect),
			dialect,
			voice: character.voice
		});
		audio = mp3.toString('base64');
	} catch (e) {
		console.warn('[neighborhood/talk] no audio:', e instanceof Error ? e.message : e);
	}

	return json({
		arabic: reply.arabic,
		english: reply.english,
		transliteration: reply.transliteration,
		suggestions: (reply.suggestions ?? []).filter((s) => s.arabic).slice(0, 3),
		world,
		finished,
		audio,
		turnsLeft: userId
			? subscribed
				? null
				: Math.max(0, FREE_TURNS_PER_DAY - turnsToday)
			: Math.max(0, ANON_TURNS - anonTurns)
	});
};
