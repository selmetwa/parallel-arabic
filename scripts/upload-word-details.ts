#!/usr/bin/env node
/**
 * Upload hand-written dictionary details into `word_details`, so dictionary
 * pages carry them in their HTML instead of generating them with Gemini on
 * first view (crawlers can't reach /api/, so they never trigger that).
 *
 * Input:  content/word-details/input/NNN.txt   id | dialect | arabic | translit | english
 * Output: content/word-details/output/NNN.txt  one line per word, 14 fields:
 *
 *   key | pos | gender | plural_ar | plural_tr | root | present_ar | present_tr |
 *   ex1_ar | ex1_tr | ex1_en | ex2_ar | ex2_tr | ex2_en
 *
 * `key` is either the word id, or the input line's English meaning, in which
 * case output line N belongs to input line N and the meanings must match.
 *
 * `-` means empty. pos is one of noun, verb, adjective, adverb, pronoun,
 * preposition, phrase, other; gender is m, f or -. Every line is checked
 * before anything is written.
 *
 * Usage:
 *   npm run upload:word-details -- --dry-run
 *   npm run upload:word-details -- --batch=001
 *   npm run upload:word-details              (every output file)
 */
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: join(ROOT, '.env') });
dotenv.config({ path: join(ROOT, '.env.local') });

const DIR = join(ROOT, 'content', 'word-details');
const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'phrase', 'other']);
const GENDER: Record<string, string | null> = { m: 'masculine', f: 'feminine', '-': null };
const ARABIC = /[؀-ۿ]/;

const opt = (s: string) => (s === '-' || s === '' ? null : s);

function parseBatch(name: string) {
	const input = readFileSync(join(DIR, 'input', name), 'utf-8')
		.split('\n')
		.filter(Boolean)
		.map((line) => line.split(' | ').map((s) => s.trim()));
	const inputIds = new Set(input.map((f) => f[0]));
	const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
	const errors: string[] = [];
	const rows = readFileSync(join(DIR, 'output', name), 'utf-8')
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line && !line.startsWith('#'))
		.flatMap((line, i) => {
			const f = line.split('|').map((s) => s.trim());
			const where = `${name}:${i + 1}`;
			if (f.length !== 14) return errors.push(`${where} has ${f.length} fields, expected 14`), [];
			const [key, pos, gender, plAr, plTr, root, prAr, prTr, e1a, e1t, e1e, e2a, e2t, e2e] = f;
			let id = key;
			if (!inputIds.has(key)) {
				const expected = input[i]?.[4] ?? '';
				if (norm(key) !== norm(expected)) {
					errors.push(`${where} "${key}" does not match input line ${i + 1} "${expected}"`);
				}
				id = input[i]?.[0] ?? key;
			}
			if (!POS.has(pos)) errors.push(`${where} bad pos "${pos}"`);
			if (!(gender in GENDER)) errors.push(`${where} bad gender "${gender}"`);
			for (const [label, text] of [['plural', plAr], ['present', prAr], ['root', root]] as const) {
				if (opt(text) && !ARABIC.test(text)) errors.push(`${where} ${label} is not Arabic: "${text}"`);
			}
			for (const tr of [plTr, prTr, e1t, e2t]) {
				if (!/^[\x20-\x7E]*$/.test(tr)) errors.push(`${where} transliteration has non-ASCII characters: "${tr}"`);
			}
			const examples = [
				[e1a, e1t, e1e],
				[e2a, e2t, e2e]
			]
				.filter(([a]) => opt(a))
				.map(([arabic, transliteration, english]) => ({ arabic, transliteration, english }));
			if (!examples.length) errors.push(`${where} has no examples`);
			for (const ex of examples) {
				if (!ARABIC.test(ex.arabic) || !opt(ex.transliteration) || !opt(ex.english)) {
					errors.push(`${where} incomplete example "${ex.arabic}"`);
				}
			}
			return [
				{
					word_id: id,
					pos,
					gender: GENDER[gender] ?? null,
					plural_arabic: opt(plAr),
					plural_transliteration: opt(plTr),
					root: opt(root),
					present_arabic: opt(prAr),
					present_transliteration: opt(prTr),
					examples
				}
			];
		});
	const missing = inputIds.size - new Set(rows.map((r) => r.word_id)).size;
	if (missing > 0) errors.push(`${name}: ${missing} input words have no output line`);
	return { rows, errors };
}

async function main() {
	const dryRun = process.argv.includes('--dry-run');
	const only = process.argv.find((a) => a.startsWith('--batch='))?.split('=')[1];
	const files = readdirSync(join(DIR, 'output'))
		.filter((f) => f.endsWith('.txt') && (!only || f === `${only}.txt`))
		.filter((f) => existsSync(join(DIR, 'input', f)))
		.sort();
	if (!files.length) throw new Error('No output batches found');

	const parsed = files.map(parseBatch);
	const errors = parsed.flatMap((p) => p.errors);
	const rows = parsed.flatMap((p) => p.rows);
	if (errors.length) {
		console.error(errors.join('\n'));
		process.exit(1);
	}
	console.log(`${files.length} batch(es), ${rows.length} words, all valid`);
	if (dryRun) return;

	const url = process.env.PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
	if (!url || !key) throw new Error('PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
	const supabase = createClient(url, key);
	for (let i = 0; i < rows.length; i += 500) {
		const { error } = await supabase.from('word_details').upsert(rows.slice(i, i + 500), { onConflict: 'word_id' });
		if (error) throw error;
	}
	console.log(`uploaded ${rows.length} rows`);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
