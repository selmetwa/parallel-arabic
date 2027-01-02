#!/usr/bin/env node
/**
 * Build guided speaking lessons from hand-written drafts.
 *
 *   content/guided/<dialect>/<topicId>.txt  →  src/lib/data/guided/<dialect>/<topicId>.json
 *   content/guided/common.txt               →  src/lib/data/guided/common.json
 *   content/guided/common.<dialect>.txt     →  common.<dialect>.json: lines that replace those for one dialect
 *   every line, recorded once               →  static/audio/guided/<hash>.mp3
 *
 * Usage:
 *   npm run build:guided                          # check every draft; records and writes nothing
 *   npm run build:guided -- --record=eg-a1-u02    # record what's missing and write the lesson's JSON
 *
 * A lesson reaches the app only once it is recorded, because that is when its
 * JSON is written. Google's voices are free up to 1M characters a month, so
 * recording stops at TUTOR_MONTHLY_LIMIT (usage is kept in google-usage.json).
 *
 * Clips are named by voice + text, so only new or edited lines are recorded.
 * To record one again (a bad take), delete its mp3 first, or if it has been
 * uploaded, add it to retakes.json (see upload-guided-audio.ts). Clips no draft
 * uses any more are listed, not deleted.
 *
 * The live app plays the clips from a bucket: `npm run upload:guided` afterwards.
 */
import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import dotenv from 'dotenv';
import { checkGuided, ClipList, isAlphabet, isScenario, parseCommon, parseGuided, type Clip } from './lib/guided-authoring';
import { guidedScriptSchema } from '../src/lib/guided/types';
import { NATIVE_VOICE_ID, PARTNER_VOICE, STRETCH_SLOW, TUTOR_VOICE } from '../src/lib/guided/voices';
import { nurVoiceFor } from '../src/lib/constants/varieties';
import { spellForSpeech } from '../src/lib/utils/speech-spelling';
import { ElevenLabsClient } from 'elevenlabs';
import { GoogleAuth } from 'google-auth-library';

dotenv.config({ path: '.env.local' });

const RECORD = (process.argv.find((a) => a.startsWith('--record='))?.slice(9) ?? '').split(',').filter(Boolean);
/** Topic ids repeat across dialects: `levantine/base-a1-u02` records one, `base-a1-u02` records every dialect's. */
const wanted = (dialect: string, id: string) => RECORD.includes(id) || RECORD.includes(`${dialect}/${id}`);
const SRC = join('content', 'guided');
const DATA = join('src', 'lib', 'data', 'guided');
const AUDIO = join('static', 'audio', 'guided');
const CONCURRENCY = 5;
const USAGE = join(SRC, 'google-usage.json');
const TUTOR_MONTHLY_LIMIT = 900_000;
/** The stock lines are shared by every lesson; their few Arabic words are Egyptian, unless common.<dialect>.txt replaces them. */
const COMMON_DIALECT = 'egyptian-arabic';

let google: GoogleAuth | null = null;

/** Counts the characters before they are sent, so a crash can only overcount. */
function spendTutorCharacters(n: number) {
	const usage: Record<string, number> = existsSync(USAGE) ? JSON.parse(readFileSync(USAGE, 'utf-8')) : {};
	const month = new Date().toISOString().slice(0, 7);
	const total = (usage[month] ?? 0) + n;
	if (total > TUTOR_MONTHLY_LIMIT) throw new Error(`Google limit: ${total} would pass ${TUTOR_MONTHLY_LIMIT} characters for ${month}`);
	writeFileSync(USAGE, JSON.stringify({ ...usage, [month]: total }, null, '\t') + '\n');
}

/** The tutor's English. Same Google credentials as /api/speech-to-text. */
async function recordTutor(text: string): Promise<Buffer> {
	if (!google) {
		const json = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON!.replace(/\\\\n/g, '\\n').replace(/\r?\n/g, '\\n');
		const credentials = JSON.parse(json);
		credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
		google = new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
	}
	spendTutorCharacters(text.length);
	const send = async () => fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
		method: 'POST',
		headers: { Authorization: `Bearer ${await google!.getAccessToken()}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			input: { text },
			voice: { languageCode: 'en-US', name: TUTOR_VOICE },
			audioConfig: { audioEncoding: 'MP3' }
		})
	});
	let res = await send();
	// Google limits requests per minute, so wait and send it again.
	for (let tries = 0; res.status === 429 && tries < 8; tries++) {
		await new Promise((r) => setTimeout(r, 15_000));
		res = await send();
	}
	if (!res.ok) throw new Error(`Google ${res.status}: ${await res.text()}`);
	return Buffer.from((await res.json()).audioContent, 'base64');
}

async function record(clip: Clip, dialect: string): Promise<Buffer> {
	if (clip.voice === 'tutor') return recordTutor(clip.text);
	const arabic = () => {
		const text = spellForSpeech(clip.text, dialect);
		// A full stop keeps the Egyptian voices from adding a vowel to the last word ("sharaba" for sharab),
		// and the Fusha, Darija, Iraqi, Khaleeji and Saudi ones from leaving seconds of silence or stray sounds after it.
		return (dialect === 'egyptian-arabic' || dialect === 'fusha' || dialect === 'darija' || dialect === 'iraqi' || dialect === 'khaleeji' || dialect === 'saudi') && !/[.!؟?]$/.test(text) ? `${text.replace(/،$/, '')}.` : text;
	};
	if (clip.voice === 'slow' && STRETCH_SLOW.has(dialect)) {
		const file = join(AUDIO, `${new ClipList(dialect).add('native', clip.text).clip}.mp3`);
		const normal = existsSync(file) ? readFileSync(file) : await record({ ...clip, voice: 'native' }, dialect);
		return execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-af', 'atempo=0.78', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { input: normal });
	}
	const nativeId = NATIVE_VOICE_ID[dialect];
	if ((clip.voice === 'native' || clip.voice === 'slow') && nativeId) {
		const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${nativeId}?output_format=mp3_44100_64`, {
			method: 'POST',
			headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				text: arabic(),
				model_id: 'eleven_turbo_v2_5',
				// 0.7 is the slowest ElevenLabs goes.
				voice_settings: { stability: 0.9, similarity_boost: 0.9, speed: clip.voice === 'slow' ? 0.7 : 0.9 }
			})
		});
		if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
		return Buffer.from(await res.arrayBuffer());
	}
	if (clip.voice === 'native' || clip.voice === 'slow') {
		const { voice, language } = nurVoiceFor(dialect);
		const res = await fetch('https://api.eesi.ai/v1/audio/speech', {
			method: 'POST',
			headers: { Authorization: `Bearer ${process.env.EESI_API_KEY}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				model: 'nur-v1',
				voice,
				input: arabic().replace(/[؟?]/g, ''),
				speed: clip.voice === 'slow' ? 0.6 : 0.9,
				...(language && { language })
			})
		});
		if (!res.ok) throw new Error(`Nur ${res.status}: ${await res.text()}`);
		return Buffer.from(await res.arrayBuffer());
	}
	const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
	const stream = await client.generate({
		voice: PARTNER_VOICE[dialect][clip.voice === 'partner-m' ? 'm' : 'f'],
		model_id: 'eleven_turbo_v2_5',
		text: arabic(),
		output_format: 'mp3_44100_64',
		voice_settings: { stability: 0.9, similarity_boost: 0.8 }
	});
	const chunks: Uint8Array[] = [];
	for await (const chunk of stream) chunks.push(chunk);
	return Buffer.concat(chunks);
}

async function main() {
	const jobs = new Map<string, { clip: Clip; dialect: string }>();
	const known = new Set<string>();
	const outputs: { file: string; data: unknown }[] = [];
	const collect = (list: ClipList, dialect: string, record: boolean) =>
		list.clips.forEach((clip, id) => {
			known.add(id);
			if (record) jobs.set(id, { clip, dialect });
		});

	const commonClips = new ClipList(COMMON_DIALECT);
	const common = parseCommon(readFileSync(join(SRC, 'common.txt'), 'utf-8'), commonClips);
	collect(commonClips, COMMON_DIALECT, RECORD.length > 0);
	outputs.push({ file: join(DATA, 'common.json'), data: common });
	for (const file of readdirSync(SRC)) {
		const dialect = file.match(/^common\.(.+)\.txt$/)?.[1];
		if (!dialect) continue;
		const clips = new ClipList(dialect);
		const lines = parseCommon(readFileSync(join(SRC, file), 'utf-8'), clips);
		const recording = readdirSync(join(SRC, dialect)).some((f) => wanted(dialect, f.replace(/\.txt$/, '')));
		collect(clips, dialect, recording);
		if (recording) outputs.push({ file: join(DATA, `common.${dialect}.json`), data: lines });
	}

	const found = new Set<string>();
	let broken = 0;
	for (const dialect of readdirSync(SRC, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
		// A dialect whose voices aren't chosen yet can be drafted and checked, not recorded.
		if (!PARTNER_VOICE[dialect] && readdirSync(join(SRC, dialect)).some((f) => wanted(dialect, f.replace(/\.txt$/, '')))) {
			throw new Error(`No partner voice for ${dialect} (src/lib/guided/voices.ts)`);
		}
		mkdirSync(join(DATA, dialect), { recursive: true });
		for (const file of readdirSync(join(SRC, dialect)).filter((f) => f.endsWith('.txt')).sort()) {
			const topicId = file.replace(/\.txt$/, '');
			found.add(topicId).add(`${dialect}/${topicId}`);
			try {
				const clips = new ClipList(dialect);
				const briefFile = (dir: string) => JSON.parse(readFileSync(join('content', dir, dialect, `${topicId}.json`), 'utf-8'));
				const brief = isAlphabet(topicId) ? undefined : isScenario(topicId) ? briefFile('guided') : briefFile('speaking-v2').roleplay;
				const steps = parseGuided(readFileSync(join(SRC, dialect, file), 'utf-8'), clips, brief);
				const script = guidedScriptSchema.parse({ topicId, dialect, steps });
				const problems = checkGuided(script);
				if (problems.length) throw new Error(problems.join('\n    '));
				const record = wanted(dialect, topicId);
				collect(clips, dialect, record);
				if (record) outputs.push({ file: join(DATA, dialect, `${topicId}.json`), data: script });
				const asks = steps.flatMap((s) => s.beats).filter((b) => b.ask).length;
				const english = [...clips.clips.values()].filter((c) => c.voice === 'tutor').reduce((n, c) => n + c.text.length, 0);
				console.log(`✓ ${topicId}: ${steps.length} sections, ${asks} speaking turns, ${clips.clips.size} clips, ${english} tutor characters`);
			} catch (e) {
				// Someone may be part-way through writing another draft; that shouldn't stop this recording.
				if (!RECORD.length || wanted(dialect, topicId)) broken++;
				console.error(`✗ ${topicId}: ${e instanceof Error ? e.message : e}`);
			}
		}
	}
	const unknown = RECORD.filter((id) => !found.has(id));
	if (unknown.length) throw new Error(`No draft for ${unknown.join(', ')}`);
	if (broken) process.exit(1);
	if (!RECORD.length) return;

	mkdirSync(AUDIO, { recursive: true });
	const missing = [...jobs.values()].filter(({ clip }) => !existsSync(join(AUDIO, `${clip.id}.mp3`)));
	// Slow clips last: some are made from the normal take.
	missing.sort((a, b) => Number(a.clip.voice === 'slow') - Number(b.clip.voice === 'slow'));
	const unused = readdirSync(AUDIO).filter((f) => !known.has(f.replace(/\.mp3$/, '')));
	if (unused.length) console.log(`${unused.length} clips are no longer used: ${unused.join(' ')}`);
	console.log(`${missing.length} of ${jobs.size} clips to record (${missing.reduce((n, m) => n + m.clip.text.length, 0)} characters)`);

	let next = 0;
	let failed = 0;
	await Promise.all(
		Array.from({ length: CONCURRENCY }, async () => {
			while (next < missing.length) {
				const { clip, dialect } = missing[next++];
				try {
					writeFileSync(join(AUDIO, `${clip.id}.mp3`), await record(clip, dialect));
				} catch (e) {
					failed++;
					console.error(`✗ ${clip.voice} "${clip.text}": ${e instanceof Error ? e.message : e}`);
				}
			}
		})
	);
	console.log(`recorded ${missing.length - failed}, failed ${failed}`);
	if (failed) process.exit(1);
	for (const { file, data } of outputs) writeFileSync(file, JSON.stringify(data, null, '\t') + '\n');
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
