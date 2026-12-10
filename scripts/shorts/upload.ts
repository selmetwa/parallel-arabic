#!/usr/bin/env node
/**
 * Upload the rendered learning shorts to the public `shorts` bucket and write
 * src/lib/data/shorts/manifest.json, which the /watch feed and the phrase and
 * how-to-say pages read. Also writes index.csv (with download links) into the
 * Desktop export folder. See docs/plans/learning-shorts.md.
 *
 *   web/<id>.mp4      the small copy the app plays
 *   master/<id>.mp4   full quality, for posting
 *   poster/<id>.jpg
 *
 * Files already in the bucket are skipped unless --force.
 *
 * Usage: npm run shorts:upload [-- --force]
 */
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import type { Short } from '../../src/lib/data/shorts/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: join(root, '.env.local') });
dotenv.config({ path: join(root, '.env') });

const url = process.env.PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
const supabase = createClient(url, serviceKey);

const BUCKET = 'shorts';
const force = process.argv.includes('--force');
const studio = join(process.env.PA_VIDEOS_DIR ?? join(homedir(), 'Projects/pa-videos'), 'shorts');
const desktop = join(homedir(), 'Desktop/parallel-arabic-shorts');

const { data: bucket } = await supabase.storage.getBucket(BUCKET);
if (!bucket) {
	const { error } = await supabase.storage.createBucket(BUCKET, {
		public: true,
		allowedMimeTypes: ['video/mp4', 'image/jpeg']
	});
	if (error) throw new Error(`Creating bucket: ${error.message}`);
	console.log(`Created public bucket ${BUCKET}`);
}

/** Names already in a folder of the bucket. */
async function listed(folder: string): Promise<Set<string>> {
	const names = new Set<string>();
	for (let offset = 0; ; offset += 1000) {
		const { data, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000, offset });
		if (error) throw new Error(`Listing ${folder}: ${error.message}`);
		for (const f of data) names.add(f.name);
		if (data.length < 1000) return names;
	}
}

const publicUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

const ids: string[] = JSON.parse(readFileSync(join(studio, 'public/specs/index.json'), 'utf8'));
const have = { web: await listed('web'), master: await listed('master'), poster: await listed('poster') };

/** Keep the `posted` column you fill in, across re-runs. */
const posted = new Map<string, string>();
if (existsSync(join(desktop, 'index.csv'))) {
	for (const row of readFileSync(join(desktop, 'index.csv'), 'utf8').split('\n').slice(1)) {
		const cells = row.split(',');
		if (cells.length > 1 && cells[cells.length - 1]) posted.set(cells[0], cells[cells.length - 1]);
	}
}

const out = join(root, 'src/lib/data/shorts/manifest.json');
const previous = new Map<string, Short>(
	existsSync(out) ? (JSON.parse(readFileSync(out, 'utf8')) as Short[]).map((s) => [s.id, s]) : []
);
const today = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

/** What the clip teaches, for VideoObject markup. */
function describe(spec: { kind: string; root?: string; title: string; lines: { arabic: string; translit: string; english: string; note?: string }[] }) {
	if (spec.kind === 'phrase') {
		const [main, ...rest] = spec.lines;
		return `${main.arabic} (${main.translit})${rest.length ? `, plus ${rest.length} other ways to say it` : ''}, with audio.`;
	}
	if (spec.kind === 'compare') return spec.lines.map((l) => `${l.note}: ${l.translit}`).join(', ') + '.';
	return `Words from the root ${spec.root}: ${spec.lines.map((l) => `${l.translit} (${l.english})`).join(', ')}.`;
}

const manifest: Short[] = [];
const csv = [['id', 'kind', 'dialect', 'title', 'file', 'masterUrl', 'posted'].join(',')];
let uploaded = 0;

for (const id of ids) {
	const files = {
		web: join(studio, 'out/web', `${id}.mp4`),
		master: join(studio, 'out/master', `${id}.mp4`),
		poster: join(studio, 'out/poster', `${id}.jpg`)
	};
	if (!Object.values(files).every(existsSync)) {
		console.warn(`… ${id}: not rendered yet, skipped`);
		continue;
	}
	for (const [folder, file] of Object.entries(files) as [keyof typeof files, string][]) {
		const name = `${id}.${folder === 'poster' ? 'jpg' : 'mp4'}`;
		if (!force && have[folder].has(name)) continue;
		const { error } = await supabase.storage.from(BUCKET).upload(`${folder}/${name}`, readFileSync(file), {
			contentType: folder === 'poster' ? 'image/jpeg' : 'video/mp4',
			cacheControl: '31536000',
			upsert: true
		});
		if (error) throw new Error(`Uploading ${folder}/${name}: ${error.message}`);
		uploaded++;
	}

	const spec = JSON.parse(readFileSync(join(studio, 'public/specs', `${id}.json`), 'utf8'));
	const durationSec = Number(
		execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', files.web])
			.toString()
			.trim()
	);
	manifest.push({
		id,
		kind: spec.kind,
		dialect: spec.dialect,
		title: spec.title,
		description: describe(spec),
		src: publicUrl(`web/${id}.mp4`),
		poster: publicUrl(`poster/${id}.jpg`),
		durationSec: Math.round(durationSec * 10) / 10,
		uploadDate: previous.get(id)?.uploadDate ?? today,
		learnHref: spec.learnHref,
		...(spec.root && { root: spec.root }),
		...(spec.phraseSlug && { phraseSlug: spec.phraseSlug }),
		...(spec.howToSaySlug && { howToSaySlug: spec.howToSaySlug })
	});
	const quote = (s: string) => `"${s.replace(/"/g, '""')}"`;
	csv.push(
		[
			id,
			spec.kind,
			spec.dialect ?? 'all-dialects',
			quote(spec.title),
			`${spec.kind}/${spec.dialect ?? 'all-dialects'}/${id}.mp4`,
			publicUrl(`master/${id}.mp4`),
			posted.get(id) ?? ''
		].join(',')
	);
}

writeFileSync(out, JSON.stringify(manifest, null, '\t') + '\n');
mkdirSync(desktop, { recursive: true });
writeFileSync(join(desktop, 'index.csv'), csv.join('\n') + '\n');
console.log(`${uploaded} files uploaded; ${manifest.length} shorts in manifest.json and ${desktop}/index.csv`);
