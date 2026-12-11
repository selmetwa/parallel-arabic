#!/usr/bin/env node
/**
 * Give every dictionary word a readable URL slug: /dictionary/{dialect}/{slug}.
 *
 * Slugs come from the English gloss and transliteration ("book-kitaab"), unique
 * per dialect. Words that already have one keep it, so URLs never move. When
 * two words want the same slug, the more frequent one gets it bare and the
 * other is numbered ("-2"). Run it after seeding new words.
 *
 * Usage:
 *   npm run backfill:word-slugs -- --dry-run
 *   npm run backfill:word-slugs
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { dictionarySlugBase, isDictionaryRow } from '../src/lib/data/dictionary';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env') });
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const url = process.env.PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
const supabase = createClient(url, key);
const dryRun = process.argv.includes('--dry-run');

interface Row {
	id: string;
	dialect: string;
	slug: string | null;
	arabic_word: string | null;
	english_word: string | null;
	transliterated_word: string | null;
	frequency: number | null;
	audio_url: string | null;
}

async function allRows(): Promise<Row[]> {
	const rows: Row[] = [];
	for (let from = 0; ; from += 1000) {
		const { data, error } = await supabase
			.from('word')
			.select('id, dialect, slug, arabic_word, english_word, transliterated_word, frequency, audio_url')
			.order('id')
			.range(from, from + 999);
		if (error) throw error;
		rows.push(...(data as Row[]));
		if (!data || data.length < 1000) return rows;
	}
}

async function main() {
	const rows = await allRows();
	const taken = new Map<string, Set<string>>();
	const takenIn = (dialect: string) => taken.get(dialect) ?? taken.set(dialect, new Set()).get(dialect)!;
	for (const row of rows) if (row.slug) takenIn(row.dialect).add(row.slug);

	const pending = rows
		.filter((row) => !row.slug && isDictionaryRow(row))
		.sort(
			(a, b) =>
				(b.frequency ?? 0) - (a.frequency ?? 0) ||
				Number(!!b.audio_url) - Number(!!a.audio_url) ||
				a.id.localeCompare(b.id)
		);

	const updates = pending.map((row) => {
		const base = dictionarySlugBase(row.english_word!, row.transliterated_word ?? '');
		const used = takenIn(row.dialect);
		let slug = base;
		for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
		used.add(slug);
		return { id: row.id, dialect: row.dialect, english: row.english_word, slug };
	});

	console.log(`${rows.length} rows, ${updates.length} need a slug.`);
	for (const u of updates.slice(0, 15)) console.log(`  ${u.dialect}/${u.slug}  ← ${u.english}`);
	if (dryRun || !updates.length) return;

	let done = 0;
	const queue = [...updates];
	await Promise.all(
		Array.from({ length: 16 }, async () => {
			for (let u = queue.shift(); u; u = queue.shift()) {
				const { error } = await supabase.from('word').update({ slug: u.slug }).eq('id', u.id);
				if (error) throw new Error(`${u.id}: ${error.message}`);
				if (++done % 1000 === 0) console.log(`  ${done}/${updates.length}`);
			}
		})
	);
	console.log(`Done: ${done} slugs written.`);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
