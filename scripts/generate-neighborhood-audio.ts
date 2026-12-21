#!/usr/bin/env node
/**
 * Record the Neighborhood story's fixed lines once, as static mp3s, so the
 * scripted chapters and learn steps never spend text-to-speech calls:
 *
 *   static/neighborhood/audio/learn/<chapter>/<phrase>.mp3   phrases taught before a chapter
 *   static/neighborhood/audio/<script>/<line>.mp3            scripted scenes, each line in its speaker's voice
 *   static/neighborhood/audio/lifelines/<id>.mp3             the five "I'm stuck" phrases
 *   static/neighborhood/audio/reactions/<character>.mp3      "OK, again, slowly" in each character's voice
 *
 * Existing files are kept unless --regenerate, so after fixing a line, delete
 * its file and run again.
 *
 * Usage:
 *   npm run generate:neighborhood-audio
 *   npm run generate:neighborhood-audio -- --regenerate
 *   npm run generate:neighborhood-audio -- --dry-run
 */

import { ElevenLabsClient } from 'elevenlabs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { getVoiceConfig } from '../src/lib/utils/voice-config';
import { spellForSpeech } from '../src/lib/utils/speech-spelling';
import { CAST, CHARACTER_IDS, type CharacterId } from '../src/lib/neighborhood/cast';
import { CHAPTERS } from '../src/lib/neighborhood/chapters';
import { LIFELINES, SCRIPTED_REACTION } from '../src/lib/neighborhood/lifelines';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env.local') });
dotenv.config({ path: join(__dirname, '..', '.env') });

const OUT = join(__dirname, '..', 'static', 'neighborhood', 'audio');
const DIALECT = 'egyptian-arabic';
const CONCURRENCY = 4;

const base = getVoiceConfig(DIALECT);
/** The teacher reading the learn phrases and lifelines. */
const TEACHER = base.voice;

/** A character's recorded voice. Am Sayed talks in Nur's voice live; recordings use the default. */
const voiceOf = (id: CharacterId) => CAST[id].voice ?? base.voice;

/** The player's lines, in a voice that isn't the character's. */
const playerAgainst = (id: CharacterId) => (voiceOf(id) === base.voice ? base.voice2 : base.voice);

type Job = { file: string; text: string; voice: string };

function jobs(regenerate: boolean): Job[] {
	const out: Job[] = [];
	const add = (dir: string[], name: string, arabic: string, voice: string) => {
		const folder = join(OUT, ...dir);
		const file = join(folder, `${name}.mp3`);
		if (!regenerate && existsSync(file)) return;
		mkdirSync(folder, { recursive: true });
		// "يعني إيه...؟" reads better without the dots.
		out.push({ file, text: spellForSpeech(arabic.replace(/\.\.\.|…/g, '').trim(), DIALECT), voice });
	};

	for (const chapter of CHAPTERS) {
		for (const p of chapter.learn) add(['learn', chapter.id], p.id, p.arabic, TEACHER);
		for (const scene of chapter.scenes) {
			if (scene.mode !== 'scripted') continue;
			const { script } = scene;
			for (const [id, entry] of Object.entries(script.text)) {
				const speaker = script.lines[id].speaker;
				add([script.id], id, entry.arabic, speaker === 'npc' ? voiceOf(scene.characterId) : playerAgainst(scene.characterId));
			}
		}
	}
	for (const l of LIFELINES) add(['lifelines'], l.id, l.arabic, TEACHER);
	for (const id of CHARACTER_IDS) add(['reactions'], id, SCRIPTED_REACTION.arabic, voiceOf(id));
	return out;
}

async function main() {
	const regenerate = process.argv.includes('--regenerate');
	const dry = process.argv.includes('--dry-run');
	const todo = jobs(regenerate && !dry);
	console.log(`recording ${todo.length} clips...`);
	if (dry) {
		for (const j of todo) console.log(`  ${j.file.slice(OUT.length + 1)}  [${j.voice}]  ${j.text}`);
		return;
	}

	const apiKey = process.env.ELEVENLABS_API_KEY;
	if (!apiKey) throw new Error('ELEVENLABS_API_KEY is required');
	const client = new ElevenLabsClient({ apiKey });

	let next = 0;
	let done = 0;
	async function worker() {
		while (next < todo.length) {
			const job = todo[next++];
			const stream = await client.generate({
				voice: job.voice,
				model_id: 'eleven_turbo_v2_5',
				text: job.text,
				output_format: 'mp3_22050_32',
				voice_settings: { stability: base.stability, similarity_boost: base.similarity_boost }
			});
			const chunks: Uint8Array[] = [];
			for await (const chunk of stream) chunks.push(chunk);
			writeFileSync(job.file, Buffer.concat(chunks));
			if (++done % 20 === 0) console.log(`  ${done}/${todo.length}`);
		}
	}
	await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	console.log(`done: ${done} clips in ${OUT}`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
