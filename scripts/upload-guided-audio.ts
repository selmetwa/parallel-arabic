#!/usr/bin/env node
/**
 * Upload the guided lessons' clips to the public `guided-audio` bucket, where the
 * live app plays them from. The mp3s stay out of git; static/audio/guided is the
 * working copy.
 *
 *   npm run upload:guided              # upload what the lessons use and the bucket lacks, then check all of it
 *   npm run upload:guided -- --check   # only check
 *
 * Run it before deploying newly recorded lessons. Browsers keep a clip for a
 * year, so an uploaded clip is never replaced. To redo one, add it to
 * content/guided/retakes.json ({ "<clip>": 2 }) and build its lesson: the new
 * take is named <clip>-2.
 */
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import dotenv from 'dotenv';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

dotenv.config({ path: '.env.local' });

const url = process.env.PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
const { storage } = createClient(url, serviceKey);

const BUCKET = 'guided-audio';
const DATA = join('src', 'lib', 'data', 'guided');
const AUDIO = join('static', 'audio', 'guided');
/** Few at a time: every upload is also a database write. */
const CONCURRENCY = 4;

/** Every clip the built lessons play. */
function usedClips(): string[] {
	const clips = new Set<string>();
	for (const file of readdirSync(DATA, { recursive: true, encoding: 'utf-8' }).filter((f) => f.endsWith('.json'))) {
		JSON.parse(readFileSync(join(DATA, file), 'utf-8'), (key, value) => {
			if (key === 'clip' && value !== 'chime') clips.add(value);
			return value;
		});
	}
	return [...clips].sort();
}

/** File name → checksum, for everything in the bucket. */
async function uploaded(): Promise<Map<string, string>> {
	const files = new Map<string, string>();
	for (let offset = 0; ; offset += 1000) {
		const { data, error } = await storage.from(BUCKET).list('', { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
		if (error) throw new Error(`Listing ${BUCKET}: ${error.message}`);
		for (const f of data) files.set(f.name, String(f.metadata?.eTag ?? '').replaceAll('"', ''));
		if (data.length < 1000) return files;
	}
}

async function upload(name: string): Promise<void> {
	for (let attempt = 1; ; attempt++) {
		const { error } = await storage.from(BUCKET).upload(name, readFileSync(join(AUDIO, name)), {
			contentType: 'audio/mpeg',
			cacheControl: '31536000'
		});
		// An earlier try can have arrived even though its reply didn't.
		if (!error || (attempt > 1 && /exists/i.test(error.message))) return;
		if (attempt === 5) throw new Error(`${name}: ${error.message}`);
		await new Promise((r) => setTimeout(r, attempt * 2000));
	}
}

async function main() {
	const names = usedClips().map((clip) => `${clip}.mp3`);
	const missing = names.filter((name) => !existsSync(join(AUDIO, name)));
	if (missing.length) throw new Error(`${missing.length} clips aren't in ${AUDIO}: ${missing.slice(0, 10).join(' ')}`);

	if (!process.argv.includes('--check')) {
		const { data: bucket } = await storage.getBucket(BUCKET);
		if (!bucket) {
			const { error } = await storage.createBucket(BUCKET, { public: true, allowedMimeTypes: ['audio/mpeg'] });
			if (error) throw new Error(`Creating bucket: ${error.message}`);
			console.log(`Created public bucket ${BUCKET}`);
		}
		const have = await uploaded();
		const todo = names.filter((name) => !have.has(name));
		console.log(`${names.length} clips in the lessons, ${todo.length} to upload`);
		let next = 0;
		await Promise.all(
			Array.from({ length: CONCURRENCY }, async () => {
				while (next < todo.length) {
					const n = next++;
					await upload(todo[n]);
					if ((n + 1) % 1000 === 0) console.log(`${n + 1} of ${todo.length}`);
				}
			})
		);
	}

	const have = await uploaded();
	const absent = names.filter((name) => !have.has(name));
	const changed = names.filter(
		(name) => have.has(name) && have.get(name) !== createHash('md5').update(readFileSync(join(AUDIO, name))).digest('hex')
	);
	if (absent.length) console.error(`Not in the bucket: ${absent.length} (${absent.slice(0, 10).join(' ')})`);
	if (changed.length) console.error(`Differ from the bucket: ${changed.join(' ')}\nRedone clips need a new name: see retakes.json above.`);
	if (absent.length || changed.length) process.exit(1);
	console.log(`All ${names.length} clips are in ${BUCKET} and match.`);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
