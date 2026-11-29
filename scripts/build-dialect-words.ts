#!/usr/bin/env node
/**
 * Build the "how to say X in Arabic" pages: one English meaning, the word for
 * it in every dialect that has one.
 *
 * The word table glosses every row in English, so rows from different
 * dialects that share a gloss are the same word. Matching follows
 * scripts/lib/word-dialects.ts (whole gloss, ambiguous glosses skipped), and a
 * meaning only gets a page when at least MIN_DIALECTS dialects have it.
 *
 * Writes src/lib/data/dialect-words/words.json. Slugs come from the gloss, so
 * they stay put across rebuilds unless the gloss itself changes.
 *
 * Usage:
 *   npm run build:dialect-words -- --dry-run
 *   npm run build:dialect-words
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync, writeFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { AMBIGUOUS_GLOSSES, glossKey, headword } from './lib/word-gloss';
import { normalise, toSlug } from './lib/word-corpus';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const OUT_FILE = join(__dirname, '..', 'src', 'lib', 'data', 'dialect-words', 'words.json');

const MIN_DIALECTS = 3;
const MAX_PER_DIALECT = 2;
const DIALECT_ORDER = ['egyptian-arabic', 'levantine', 'darija', 'iraqi', 'khaleeji', 'saudi', 'fusha'];
/** Catch-all buckets, not topics. */
const NON_TOPIC_CATEGORIES = new Set(['all', 'most_common']);

interface WordRow {
	id: string;
	dialect: string;
	arabic_word: string | null;
	english_word: string | null;
	transliterated_word: string | null;
	category: string | null;
	audio_url: string | null;
	frequency: number | null;
}

/** Same rule as build-word-pages.ts: third-party http hotlinks don't play on our https pages. */
function ownAudioUrl(url: string | null | undefined): string | null {
	if (!url || url.startsWith('http://') || url.includes('lingualism.com')) return null;
	return url;
}

/** Words and short phrases only; the table also holds example sentences. */
function isWord(row: WordRow): boolean {
	const english = (row.english_word ?? '').trim();
	const arabic = headword(row.arabic_word);
	if (!english || english.length > 40 || english.includes('__') || /[.?!؟]$/.test(english)) return false;
	if (!/[؀-ۿ]/.test(arabic) || arabic.split(/\s+/).length > 3) return false;
	return true;
}

async function loadRows(): Promise<WordRow[]> {
	const url = process.env.PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
	if (!url || !key) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
	const supabase = createClient(url, key);
	const rows: WordRow[] = [];
	for (let from = 0; ; from += 1000) {
		const { data, error } = await supabase
			.from('word')
			.select('id, dialect, arabic_word, english_word, transliterated_word, category, audio_url, frequency')
			.order('id')
			.range(from, from + 999);
		if (error) throw error;
		if (!data?.length) break;
		rows.push(...(data as WordRow[]));
		if (data.length < 1000) break;
	}
	return rows;
}

async function main() {
	const dryRun = process.argv.includes('--dry-run');
	const rows = (await loadRows()).filter(isWord);
	console.log(`word table: ${rows.length} usable rows`);

	const byGloss = new Map<string, WordRow[]>();
	for (const row of rows) {
		const key = glossKey(row.english_word);
		if (AMBIGUOUS_GLOSSES.has(key)) continue;
		if (!byGloss.has(key)) byGloss.set(key, []);
		byGloss.get(key)!.push(row);
	}

	const taken = new Set<string>();
	const groups = [...byGloss.entries()]
		.filter(([, matches]) => new Set(matches.map((r) => r.dialect)).size >= MIN_DIALECTS)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([gloss, matches]) => {
			const entries = DIALECT_ORDER.flatMap((dialect) => {
				const seen = new Set<string>();
				return matches
					.filter((r) => r.dialect === dialect)
					.sort(
						(a, b) =>
							Number(!!ownAudioUrl(b.audio_url)) - Number(!!ownAudioUrl(a.audio_url)) ||
							(b.frequency ?? 0) - (a.frequency ?? 0) ||
							a.id.localeCompare(b.id)
					)
					.filter((r) => {
						const key = normalise(headword(r.arabic_word));
						if (seen.has(key)) return false;
						seen.add(key);
						return true;
					})
					.slice(0, MAX_PER_DIALECT)
					.map((r) => ({
						dialect,
						id: r.id,
						arabic: headword(r.arabic_word),
						transliteration: headword(r.transliterated_word),
						audioUrl: ownAudioUrl(r.audio_url)
					}));
			});

			const categoryCounts = new Map<string, number>();
			for (const r of matches) {
				const c = r.category?.replace(/_\d+$/, '');
				if (c && !NON_TOPIC_CATEGORIES.has(c)) categoryCounts.set(c, (categoryCounts.get(c) ?? 0) + 1);
			}
			const category = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

			return {
				slug: toSlug(gloss, entries[0].arabic, taken),
				english: matches[0].english_word!.trim(),
				category,
				entries
			};
		});

	console.log(`${groups.length} meanings in ${MIN_DIALECTS}+ dialects`);
	if (dryRun) {
		for (const g of groups.slice(0, 60)) {
			console.log(`${g.slug.padEnd(28)} ${g.entries.map((e) => `${e.dialect.slice(0, 3)}:${e.arabic}`).join('  ')}`);
		}
		return;
	}

	mkdirSync(dirname(OUT_FILE), { recursive: true });
	writeFileSync(OUT_FILE, JSON.stringify(groups) + '\n');
	console.log(`wrote ${OUT_FILE}`);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
