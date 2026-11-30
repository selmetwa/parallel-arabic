#!/usr/bin/env node
/**
 * Build the specs and audio for the learning shorts, which are rendered with
 * Remotion in ~/Projects/pa-videos/shorts (see docs/plans/learning-shorts.md).
 *
 * Three formats, all from data already in the app:
 *   phrase:  a phrase from the phrasebook, its literal meaning and two variants
 *   compare: one word said in every dialect (dialect-match sets)
 *   root:    a three-letter root and the words built from it (Fusha)
 *
 * Writes <PA_VIDEOS_DIR>/shorts/public/specs/<id>.json and
 * public/audio/<id>/<n>.mp3 (silence trimmed), plus specs/index.json.
 * Existing mp3s are kept unless --regenerate.
 *
 * Usage:
 *   npm run shorts:build [-- --kind phrase|compare|root] [--dialect egyptian-arabic] [--limit 3] [--regenerate]
 */
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { homedir } from 'os';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync } from 'fs';
import { execFileSync } from 'child_process';
import { ElevenLabsClient } from 'elevenlabs';
import { nurVoiceFor } from '../../src/lib/constants/varieties';
import { getVoiceConfig } from '../../src/lib/utils/voice-config';
import { spellForSpeech } from '../../src/lib/utils/speech-spelling';
import { PHRASE_DIALECTS } from '../../src/lib/constants/phrase-seeds';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: join(root, '.env.local') });
dotenv.config({ path: join(root, '.env') });

/** Nur, as in the app. Without its key, ElevenLabs (the app's fallback voice) speaks instead. */
const key = process.env.EESI_API_KEY;
const elevenKey = process.env.ELEVENLABS_API_KEY;
if (!key && !elevenKey) throw new Error('Missing EESI_API_KEY and ELEVENLABS_API_KEY');
if (!key) console.warn('⚠ EESI_API_KEY is not set: using ElevenLabs voices, not the Nur voices the app uses');

const args = process.argv.slice(2);
const arg = (name: string) => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 ? args[i + 1] : undefined;
};
const onlyKind = arg('kind');
const onlyDialect = arg('dialect');
const limit = arg('limit') ? Number(arg('limit')) : Infinity;
const regenerate = args.includes('--regenerate');

const studio = join(process.env.PA_VIDEOS_DIR ?? join(homedir(), 'Projects/pa-videos'), 'shorts/public');
const specDir = join(studio, 'specs');
mkdirSync(specDir, { recursive: true });

const FPS = 30;

const DIALECT_NAME: Record<string, string> = {
	'egyptian-arabic': 'Egyptian Arabic',
	levantine: 'Levantine Arabic',
	darija: 'Moroccan Darija',
	fusha: 'Modern Standard Arabic',
	iraqi: 'Iraqi Arabic',
	khaleeji: 'Gulf Arabic',
	saudi: 'Saudi Arabic'
};

/** Root letters to Latin, for readable ids: ك ت ب → root-ktb. */
const LETTER: Record<string, string> = {
	ا: 'a', أ: 'a', إ: 'a', آ: 'a', ء: 'q', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh',
	ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'e', غ: 'gh', ف: 'f', ق: 'q', ك: 'k',
	ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'y', ؤ: 'w', ئ: 'y'
};

export interface ShortLine {
	arabic: string;
	translit: string;
	english: string;
	/** Small text under the line: a literal meaning, a dialect name. */
	note?: string;
	/** Path under public/, for Remotion's staticFile(). */
	audio: string;
	audioFrames: number;
}

export interface ShortSpec {
	id: string;
	kind: 'phrase' | 'compare' | 'root';
	/** The dialect the clip teaches; compare clips span all of them. */
	dialect: string | null;
	title: string;
	/** Root clips: the root letters, e.g. "ك ت ب". */
	root?: string;
	lines: ShortLine[];
	learnHref: string;
	phraseSlug?: string;
	howToSaySlug?: string;
}

type Draft = Omit<ShortSpec, 'lines'> & {
	lines: (Omit<ShortLine, 'audio' | 'audioFrames'> & { speakAs: string })[];
};

function readJson<T>(path: string): T {
	return JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
}

function phraseDrafts(): Draft[] {
	const drafts: Draft[] = [];
	for (const dialect of PHRASE_DIALECTS) {
		if (onlyDialect && dialect !== onlyDialect) continue;
		const dir = join(root, 'src/lib/data/phrases', dialect);
		for (const file of readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()) {
			const p = readJson<{
				slug: string;
				english: string;
				arabic: string;
				transliteration: string;
				literal?: string;
				variants: { arabic: string; transliteration: string; english: string }[];
			}>(`src/lib/data/phrases/${dialect}/${file}`);
			drafts.push({
				id: `phrase-${dialect}-${p.slug}`,
				kind: 'phrase',
				dialect,
				title: `How to say "${p.english}" in ${DIALECT_NAME[dialect]}`,
				learnHref: `/${dialect}/phrases/${p.slug}`,
				phraseSlug: p.slug,
				lines: [
					{
						arabic: p.arabic,
						translit: p.transliteration,
						english: p.english,
						note: p.literal ? `literally: "${p.literal}"` : undefined,
						speakAs: dialect
					},
					...p.variants.slice(0, 2).map((v) => ({
						arabic: v.arabic,
						translit: v.transliteration,
						english: v.english,
						speakAs: dialect
					}))
				]
			});
		}
	}
	return drafts;
}

function compareDrafts(): Draft[] {
	const sets = readJson<
		{ id: string; english: string; forms: Record<string, { arabic: string; transliteration: string }> }[]
	>('src/lib/data/dialect-match/sets.json');
	const howToSay = new Set(
		readJson<{ slug: string }[]>('src/lib/data/dialect-words/words.json').map((g) => g.slug)
	);
	return sets.map((set) => {
		const slug = howToSay.has(set.id) ? set.id : undefined;
		return {
			id: `compare-${set.id}`,
			kind: 'compare',
			dialect: null,
			title: `"${set.english.replace(/\s*\(.*\)$/, '')}" in 7 Arabic dialects`,
			learnHref: slug ? `/how-to-say/${slug}` : '/learn/game/dialect-match',
			howToSaySlug: slug,
			lines: PHRASE_DIALECTS.filter((d) => set.forms[d]).map((d) => ({
				arabic: set.forms[d].arabic,
				translit: set.forms[d].transliteration,
				english: set.english,
				note: DIALECT_NAME[d],
				speakAs: d
			}))
		};
	});
}

function rootDrafts(): Draft[] {
	const roots = readJson<{ root: string; meaning: string; words: [string, string, string][] }[]>(
		'src/lib/data/daily-root/roots.json'
	);
	const seen = new Map<string, number>();
	return roots.map((r) => {
		let id = `root-${r.root.split(' ').map((l) => LETTER[l] ?? 'x').join('')}`;
		const n = (seen.get(id) ?? 0) + 1;
		seen.set(id, n);
		if (n > 1) id += `-${n}`;
		return {
			id,
			kind: 'root',
			dialect: 'fusha',
			root: r.root,
			title: `One Arabic root, ${r.words.length} words: ${r.meaning}`,
			learnHref: '/dictionary/fusha',
			lines: r.words.map(([arabic, translit, english]) => ({ arabic, translit, english, speakAs: 'fusha' }))
		};
	});
}

let elevenlabs: ElevenLabsClient | null = null;

/** Ids whose audio fell back to ElevenLabs, listed at the end so they can be redone with --regenerate. */
const fellBack = new Set<string>();

/** Nur, as in the app; ElevenLabs if Nur has no key or fails (outage, credits). */
async function speak(text: string, dialect: string, id: string): Promise<Buffer> {
	const input = spellForSpeech(text.replace(/[؟?!.،]+$/, ''), dialect);
	if (key) {
		try {
			return await nurSpeech(input, dialect);
		} catch (err) {
			console.warn(`⚠ ${id}: Nur failed, using ElevenLabs:`, err instanceof Error ? err.message : err);
		}
	}
	if (!elevenKey) throw new Error(`${id}: Nur failed and ELEVENLABS_API_KEY is not set`);
	fellBack.add(id);
	elevenlabs ??= new ElevenLabsClient({ apiKey: elevenKey });
	const voice = getVoiceConfig(dialect);
	const stream = await elevenlabs.generate({
		voice: voice.voice,
		model_id: 'eleven_turbo_v2_5',
		text: input,
		voice_settings: { stability: voice.stability, similarity_boost: voice.similarity_boost }
	});
	const chunks: Uint8Array[] = [];
	for await (const chunk of stream) chunks.push(chunk);
	return Buffer.concat(chunks);
}

async function nurSpeech(input: string, dialect: string): Promise<Buffer> {
	const { voice, language } = nurVoiceFor(dialect);
	for (let attempt = 1; ; attempt++) {
		const res = await fetch('https://api.eesi.ai/v1/audio/speech', {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				model: 'nur-v1',
				voice,
				input,
				speed: 0.9,
				...(language && { language })
			})
		});
		if (res.ok) return Buffer.from(await res.arrayBuffer());
		if (attempt >= 3 || res.status < 500) throw new Error(`EESI ${res.status}: ${await res.text()}`);
		await new Promise((r) => setTimeout(r, 2000 * attempt));
	}
}

/** Trim leading and trailing silence in place (dead air would become dead frames) and even out loudness. */
function trimSilence(file: string) {
	const tmp = `${file}.tmp.mp3`;
	execFileSync('ffmpeg', [
		'-y', '-loglevel', 'error', '-i', file,
		'-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11',
		'-ar', '44100', '-b:a', '128k', tmp
	]);
	renameSync(tmp, file);
}

function durationFrames(file: string): number {
	const sec = Number(
		execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()
	);
	return Math.ceil(sec * FPS);
}

const drafts = [
	...(!onlyKind || onlyKind === 'phrase' ? phraseDrafts() : []),
	...(!onlyKind || onlyKind === 'compare' ? compareDrafts() : []),
	...(!onlyKind || onlyKind === 'root' ? rootDrafts() : [])
].slice(0, limit);

for (const draft of drafts) {
	const audioDir = join(studio, 'audio', draft.id);
	mkdirSync(audioDir, { recursive: true });
	const lines: ShortLine[] = [];
	for (const [i, { speakAs, ...line }] of draft.lines.entries()) {
		const rel = `audio/${draft.id}/${i}.mp3`;
		const file = join(studio, rel);
		if (regenerate || !existsSync(file)) {
			writeFileSync(file, await speak(line.arabic, speakAs, draft.id));
			trimSilence(file);
		}
		lines.push({ ...line, audio: rel, audioFrames: durationFrames(file) });
	}
	const spec: ShortSpec = { ...draft, lines };
	writeFileSync(join(specDir, `${draft.id}.json`), JSON.stringify(spec, null, '\t'));
	console.log(`✓ ${draft.id} (${lines.length} lines)`);
}

const ids = readdirSync(specDir)
	.filter((f) => f.endsWith('.json') && f !== 'index.json')
	.map((f) => f.replace(/\.json$/, ''))
	.sort();
writeFileSync(join(specDir, 'index.json'), JSON.stringify(ids, null, '\t'));
console.log(`${drafts.length} built, ${ids.length} specs in ${specDir}`);
if (fellBack.size) console.warn(`⚠ ElevenLabs voice used for: ${[...fellBack].join(', ')}`);
