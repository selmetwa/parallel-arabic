/**
 * The dictionary: search over the `word` table, plus per-word grammar details
 * (gender, plural, root, examples) that are generated the first time an entry
 * is opened and cached in `word_details` (docs/sql/2026-10-26-dictionary.sql).
 */
import { createClient } from '@supabase/supabase-js';
import { getCache } from '@vercel/functions';
import { createGeminiClient } from '$lib/server/gemini-client';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import { env } from '$env/dynamic/private';
import { supabase } from '$lib/supabaseClient';
import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';
import { generateContentWithRetry } from '$lib/utils/gemini-api-retry';
import { parseJsonFromGeminiResponse } from '$lib/utils/gemini-json-parser';
import { getDialectSystemInstruction } from '$lib/data/dialect-rules-v2';
import { formatDialectName } from '$lib/utils/seo';
import { verbIndexFor } from '$lib/data/verb-conjugations/manifest';
import { getWord, wordSlugsFor } from '$lib/data/words/manifest';
import {
	asciiTranslit,
	categoryLabel,
	dictionaryHref,
	isDictionaryRow,
	isUuid,
	topicSlug,
	type DictionaryDetails,
	type DictionaryExample,
	type DictionaryWord
} from '$lib/data/dictionary';

export { asciiTranslit, categoryLabel };
export type { DictionaryDetails, DictionaryExample, DictionaryWord };

// Writes to word_details need the service role: the table is read-only to anon.
const admin = createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/** Arabic as stored in word.arabic_plain: no harakat or tatweel, plain alif. */
export function plainArabic(text: string): string {
	return stripArabicDiacritics(text).replace(/[أإآ]/g, 'ا').trim();
}

const COLUMNS = 'id, slug, arabic_word, english_word, transliterated_word, category, audio_url, frequency';

interface WordRow {
	id: string;
	slug: string | null;
	arabic_word: string;
	english_word: string;
	transliterated_word: string | null;
	category: string | null;
	audio_url: string | null;
	frequency: number | null;
}

function toWord(row: WordRow): DictionaryWord {
	return {
		id: row.id,
		slug: row.slug,
		arabic: row.arabic_word,
		english: row.english_word,
		transliteration: asciiTranslit(row.transliterated_word ?? ''),
		category: row.category,
		audioUrl: row.audio_url
	};
}

const isDictionaryWord = (row: WordRow) => isDictionaryRow(row);

function cleanEnglish(english: string): string {
	return english
		.toLowerCase()
		.replace(/\(.*?\)/g, '')
		.replace(/^to\s+/, '')
		.trim();
}

function rank(row: WordRow, q: string, qArabic: string): number {
	const english = cleanEnglish(row.english_word);
	const senses = english.split(/[,;/]/).map((s) => s.trim());
	const arabic = plainArabic(row.arabic_word);
	const translit = (row.transliterated_word ?? '').toLowerCase();
	if (senses.includes(q) || (qArabic && arabic === qArabic) || translit === q) return 0;
	if (senses.some((s) => s.startsWith(q)) || (qArabic && arabic.startsWith(qArabic))) return 1;
	if (new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(english)) return 2;
	return 3;
}

// PostgREST `or` filters treat these as syntax.
function sanitize(q: string): string {
	return q.replace(/[,()%*\\:"']/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function searchDictionary(
	dialect: string,
	query: string,
	limit = 40
): Promise<DictionaryWord[]> {
	const q = sanitize(query).toLowerCase();
	if (!q) return [];
	const qArabic = /[؀-ۿ]/.test(q) ? plainArabic(q) : '';

	const filter = qArabic
		? `arabic_plain.ilike.%${qArabic}%`
		: `english_word.ilike.%${q}%,transliterated_word.ilike.%${q}%`;

	let { data, error } = await supabase
		.from('word')
		.select(COLUMNS)
		.eq('dialect', dialect)
		.or(filter)
		.limit(300);

	// Before the migration adds arabic_plain, fall back to the raw column.
	if (error && qArabic) {
		({ data, error } = await supabase
			.from('word')
			.select(COLUMNS)
			.eq('dialect', dialect)
			.ilike('arabic_word', `%${qArabic}%`)
			.limit(300));
	}
	if (error) throw error;

	const seen = new Set<string>();
	return ((data ?? []) as WordRow[])
		.filter(isDictionaryWord)
		.sort(
			(a, b) =>
				rank(a, q, qArabic) - rank(b, q, qArabic) ||
				(b.frequency ?? 0) - (a.frequency ?? 0) ||
				Number(!!b.audio_url) - Number(!!a.audio_url) ||
				a.english_word.length - b.english_word.length
		)
		.filter((row) => {
			const key = `${plainArabic(row.arabic_word)}|${cleanEnglish(row.english_word)}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.slice(0, limit)
		.map(toWord);
}

/** A dictionary word as the browse pages, neighbour links and sitemaps need it. */
export interface ListedWord extends DictionaryWord {
	frequency: number;
	/** Grammar details are cached, so the page renders them for crawlers. */
	hasDetails: boolean;
}

const LIST_TTL = 60 * 60 * 1000;
const listCache = new Map<string, { at: number; words: Promise<ListedWord[]> }>();

/**
 * Every dictionary word in a dialect, one per word: rows that aren't words are
 * dropped and duplicate rows (same Arabic and meaning) keep the best one. Kept
 * for an hour per server instance; the browse pages, the entry page's
 * neighbour links and the sitemaps all read it.
 */
export function dialectWordList(dialect: string): Promise<ListedWord[]> {
	const cached = listCache.get(dialect);
	if (cached && Date.now() - cached.at < LIST_TTL) return cached.words;
	const words = loadWordList(dialect);
	listCache.set(dialect, { at: Date.now(), words });
	words.catch(() => listCache.delete(dialect));
	return words;
}

type ListedRow = WordRow & { word_details: unknown };

// Server instances come and go, so the in-memory cache above misses often and
// each miss re-downloads every page of the dialect (megabytes of egress).
// Pages are also kept in Vercel's Runtime Cache, which every instance in a
// region shares. One page each, because an item can be at most 2 MB.
const pageCache = getCache({ namespace: 'dictionary-list' });
const PAGE_TTL = 6 * 60 * 60;

async function loadPage(dialect: string, from: number): Promise<ListedRow[]> {
	const key = `${dialect}:${from}`;
	const cached = (await pageCache.get(key).catch(() => null)) as ListedRow[] | null;
	if (cached) return cached;
	const { data, error } = await supabase
		.from('word')
		.select(`${COLUMNS}, word_details(word_id)`)
		.eq('dialect', dialect)
		.order('id')
		.range(from, from + 999);
	if (error) throw error;
	const rows = (data ?? []) as unknown as ListedRow[];
	await pageCache.set(key, rows, { ttl: PAGE_TTL, name: 'dictionary-list-page' }).catch(() => {});
	return rows;
}

async function loadWordList(dialect: string): Promise<ListedWord[]> {
	const rows: ListedRow[] = [];
	for (let from = 0; ; from += 1000) {
		const data = await loadPage(dialect, from);
		if (!data.length) break;
		rows.push(...data);
		if (data.length < 1000) break;
	}

	const best = new Map<string, ListedRow>();
	for (const row of rows) {
		if (!isDictionaryWord(row)) continue;
		const key = `${plainArabic(row.arabic_word)}|${cleanEnglish(row.english_word)}`;
		const current = best.get(key);
		if (
			!current ||
			(row.frequency ?? 0) > (current.frequency ?? 0) ||
			((row.frequency ?? 0) === (current.frequency ?? 0) && !!row.audio_url && !current.audio_url)
		) {
			best.set(key, row);
		}
	}
	const hasDetails = (d: unknown) => (Array.isArray(d) ? d.length > 0 : !!d);
	return [...best.values()].map((row) => ({
		...toWord(row),
		frequency: row.frequency ?? 0,
		hasDetails: hasDetails(row.word_details)
	}));
}

export interface DictionaryTopic {
	slug: string;
	label: string;
	count: number;
}

/** The topics a dialect's words are filed under, each with its own page. */
export async function dictionaryTopics(dialect: string): Promise<DictionaryTopic[]> {
	const topics = new Map<string, DictionaryTopic>();
	for (const word of await dialectWordList(dialect)) {
		if (!word.category) continue;
		const slug = topicSlug(word.category);
		const topic = topics.get(slug) ?? { slug, label: categoryLabel(word.category), count: 0 };
		topic.count++;
		topics.set(slug, topic);
	}
	return [...topics.values()].sort((a, b) => a.label.localeCompare(b.label));
}

const englishKey = (word: DictionaryWord) => cleanEnglish(word.english).replace(/^[^a-z0-9]+/, '');

/** A topic's words, alphabetical by English, or null for an unknown topic. */
export async function topicWords(
	dialect: string,
	topic: string
): Promise<{ label: string; words: ListedWord[] } | null> {
	const words = (await dialectWordList(dialect))
		.filter((word) => word.category && topicSlug(word.category) === topic)
		.sort((a, b) => englishKey(a).localeCompare(englishKey(b), 'en'));
	if (!words.length) return null;
	return { label: categoryLabel(words[0].category!), words };
}

/**
 * The words either side of this one in its topic's alphabetical list. Every
 * entry links to its neighbours, so each one is reachable from another entry,
 * not just from the sitemap.
 */
export async function topicNeighbours(dialect: string, word: DictionaryWord, take = 12): Promise<ListedWord[]> {
	if (!word.category) return [];
	const listed = await topicWords(dialect, topicSlug(word.category));
	if (!listed) return [];
	const others = listed.words.filter((w) => w.id !== word.id);
	const at = Math.max(0, listed.words.findIndex((w) => w.id === word.id));
	const start = Math.max(0, Math.min(at - take / 2, others.length - take));
	return others.slice(start, start + take);
}

/**
 * Other words in the dialect built on the same root letters. Queried from
 * word_details so the index on root narrows it to a few dozen rows: starting
 * from word looks up the details of every word in the dialect.
 */
export async function sameRootWords(dialect: string, word: DictionaryWord, root: string, take = 12): Promise<DictionaryWord[]> {
	const { data, error } = await supabase
		.from('word_details')
		.select(`word!inner(${COLUMNS})`)
		.eq('root', root)
		.eq('word.dialect', dialect)
		.neq('word_id', word.id)
		.order('word(frequency)', { ascending: false, nullsFirst: false })
		.limit(40);
	if (error) throw error;
	const seen = new Set([plainArabic(word.arabic)]);
	return ((data ?? []) as unknown as { word: WordRow }[])
		.map((row) => row.word)
		.filter(isDictionaryWord)
		.filter((row) => {
			const arabic = plainArabic(row.arabic_word);
			if (seen.has(arabic)) return false;
			seen.add(arabic);
			return true;
		})
		.slice(0, take)
		.map(toWord);
}

/** How many entries per dialect go in its sitemap. Raise as they get indexed. */
export const DICTIONARY_SITEMAP_PER_DIALECT = 500;

/**
 * A dialect's dictionary URLs worth submitting: its topic pages, and its
 * strongest entries (details cached, then audio, then frequency). Words with a
 * hand-built page under /{dialect}/word are left to that page.
 */
export async function dictionarySitemapPaths(dialect: string): Promise<string[]> {
	const curated = new Set(wordSlugsFor(dialect).map((slug) => plainArabic(getWord(dialect, slug)!.arabic)));
	const entries = (await dialectWordList(dialect))
		.filter((word) => word.slug && word.hasDetails && !curated.has(plainArabic(word.arabic)))
		.sort((a, b) => Number(!!b.audioUrl) - Number(!!a.audioUrl) || b.frequency - a.frequency)
		.slice(0, DICTIONARY_SITEMAP_PER_DIALECT);
	const topics = await dictionaryTopics(dialect);
	return [
		...topics.map((topic) => `/dictionary/${dialect}/topic/${topic.slug}`),
		...entries.map((word) => dictionaryHref(dialect, word))
	];
}

/** Slugs for a handful of word ids, for links built from stored ids. */
export async function slugsForIds(ids: string[]): Promise<Map<string, string>> {
	if (!ids.length) return new Map();
	const { data, error } = await supabase.from('word').select('id, slug').in('id', ids).not('slug', 'is', null);
	// Links are extras on the pages that ask; a failed lookup shouldn't fail the page.
	if (error) {
		console.error('[dictionary] slug lookup failed:', error.message);
		return new Map();
	}
	return new Map((data ?? []).map((row) => [row.id as string, row.slug as string]));
}

const senses = (english: string) =>
	cleanEnglish(english)
		.split(/[,;/]/)
		.map((sense) => sense.trim().replace(/^to\s+/, ''))
		.filter(Boolean);

/** Whether two glosses share a meaning: "to teach" and "teach, instruct" do; "to teach" and "science" don't. */
function sameMeaning(a: string, b: string): boolean {
	const bSenses = senses(b);
	return senses(a).some((sense) => bSenses.includes(sense));
}

/**
 * Dictionary links for words met elsewhere (story vocab, verbs), keyed by the
 * Arabic as given. Unvowelled Arabic is ambiguous (علم is both "teach" and
 * "science"), so the English has to share a meaning too. Only words with a
 * slug; the most frequent match wins.
 */
export async function dictionaryLinksFor(
	dialect: string,
	words: { arabic: string; english: string }[]
): Promise<Record<string, string>> {
	const plainOf = (arabic: string) => plainArabic(arabic.split(/[،,(]/)[0]);
	const plains = [...new Set(words.map((w) => plainOf(w.arabic)).filter(Boolean))];
	if (!plains.length) return {};
	const { data, error } = await supabase
		.from('word')
		.select(`${COLUMNS}, arabic_plain`)
		.eq('dialect', dialect)
		.in('arabic_plain', plains)
		.not('slug', 'is', null)
		.order('frequency', { ascending: false, nullsFirst: false });
	if (error) {
		console.error('[dictionary] link lookup failed:', error.message);
		return {};
	}
	const rows = ((data ?? []) as unknown as (WordRow & { arabic_plain: string })[]).filter(isDictionaryWord);
	const links: Record<string, string> = {};
	for (const word of words) {
		const plain = plainOf(word.arabic);
		const row = rows.find((r) => r.arabic_plain === plain && sameMeaning(word.english, r.english_word));
		if (row) links[word.arabic] = dictionaryHref(dialect, row);
	}
	return links;
}

/**
 * An entry by its URL segment (the slug, or the word id for old links), with
 * its details if they're already cached, in one query. Never generates
 * details: the page load uses this so crawlers (which can't reach /api/) see
 * them in the HTML, without every crawled page costing a model call.
 */
export async function getDictionaryEntry(
	dialect: string,
	slugOrId: string
): Promise<{ word: DictionaryWord; details: DictionaryDetails | null } | null> {
	const { data, error } = await supabase
		.from('word')
		.select(`${COLUMNS}, word_details(${DETAIL_COLUMNS})`)
		.eq('dialect', dialect)
		.eq(isUuid(slugOrId) ? 'id' : 'slug', slugOrId)
		.maybeSingle();
	if (error) throw error;
	if (!data) return null;
	const { word_details, ...row } = data as unknown as WordRow & { word_details: DetailsRow | DetailsRow[] | null };
	const detailsRow = Array.isArray(word_details) ? (word_details[0] ?? null) : word_details;
	const word = toWord(row);
	return { word, details: detailsRow ? toDetails(dialect, word, detailsRow) : null };
}

/** Cache key for an entry page's data, by its slug. */
export const dictionaryEntryCacheKey = (dialect: string, slug: string) => `dictionary:entry:${dialect}:${slug}`;

/**
 * Cached entry pages. Vercel's Runtime Cache, not Redis: there are thousands of
 * entries (crawlers visit them all) and they filled the 30 MB Redis, which
 * then refused every write. The Runtime Cache evicts the oldest when full.
 */
export const dictionaryEntryCache = getCache({ namespace: 'dictionary-entry' });

export async function getDictionaryWord(dialect: string, id: string): Promise<DictionaryWord | null> {
	const { data, error } = await supabase
		.from('word')
		.select(COLUMNS)
		.eq('id', id)
		.eq('dialect', dialect)
		.maybeSingle();
	if (error) throw error;
	return data ? toWord(data as WordRow) : null;
}

// --- details -----------------------------------------------------------------

const detailsSchema = z.object({
	pos: z.enum(['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'phrase', 'other']),
	gender: z.enum(['masculine', 'feminine', 'none']),
	pluralArabic: z.string(),
	pluralTransliteration: z.string(),
	root: z.string(),
	presentArabic: z.string(),
	presentTransliteration: z.string(),
	examples: z.array(
		z.object({ arabic: z.string(), transliteration: z.string(), english: z.string() })
	)
});

const detailsJsonSchema = zodToJsonSchema(detailsSchema);

interface DetailsRow {
	pos: string | null;
	gender: string | null;
	plural_arabic: string | null;
	plural_transliteration: string | null;
	root: string | null;
	present_arabic: string | null;
	present_transliteration: string | null;
	examples: DictionaryExample[] | null;
}

/** Story sentences that already illustrate this word, from the word pages. */
function storyExamples(dialect: string, word: DictionaryWord): { examples: DictionaryExample[]; slug: string | null } {
	const target = plainArabic(word.arabic);
	for (const slug of wordSlugsFor(dialect)) {
		const entry = getWord(dialect, slug);
		if (entry && plainArabic(entry.arabic) === target) {
			return {
				slug,
				examples: entry.examples.slice(0, 2).map(({ arabic, transliteration, english }) => ({ arabic, transliteration, english }))
			};
		}
	}
	return { examples: [], slug: null };
}

function conjugationSlugFor(dialect: string, word: DictionaryWord): string | null {
	const target = plainArabic(word.arabic.split(/[،,]/)[0]);
	return verbIndexFor(dialect).find((v) => plainArabic(v.arabic) === target)?.slug ?? null;
}

async function generateDetails(dialect: string, word: DictionaryWord, haveExamples: number) {
	const apiKey = env['GEMINI_API_KEY'];
	if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');
	const ai = createGeminiClient(apiKey);
	const dialectName = formatDialectName(dialect);
	const wanted = Math.max(1, 2 - haveExamples);

	const prompt = `You are writing a learner's dictionary entry for a ${dialectName} word.

Word: ${word.arabic}
Transliteration: ${word.transliteration}
Meaning: ${word.english}

Fill in:
- pos: the part of speech.
- gender: "masculine" or "feminine" for nouns (and adjectives in their base form use "masculine"); "none" otherwise.
- pluralArabic / pluralTransliteration: the everyday ${dialectName} plural for nouns and adjectives; "" if there is none.
- root: the Arabic root letters separated by spaces (e.g. "ك ت ب"); "" for loanwords, particles or phrases without a clear root.
- presentArabic / presentTransliteration: for verbs, the ${dialectName} present-tense "he" form; "" otherwise.
- examples: ${wanted} short, natural ${dialectName} example sentence${wanted > 1 ? 's' : ''} using the word, each with transliteration and an English translation.

Transliteration style: 3 for ع, 7 for ح, 2 for ء, gh, kh, sh, double vowels for long vowels, no accent marks.`;

	const response = await generateContentWithRetry(ai, {
		model: 'gemini-2.5-flash',
		contents: prompt,
		config: {
			temperature: 0.2,
			systemInstruction: getDialectSystemInstruction(dialect),
			responseMimeType: 'application/json',
			responseJsonSchema: detailsJsonSchema
		}
	});
	if (!response.text) throw new Error('No content from Gemini');
	return parseJsonFromGeminiResponse(response.text, detailsSchema);
}

const DETAIL_COLUMNS =
	'pos, gender, plural_arabic, plural_transliteration, root, present_arabic, present_transliteration, examples';

async function cachedDetailsRow(wordId: string): Promise<DetailsRow | null> {
	const { data } = await supabase.from('word_details').select(DETAIL_COLUMNS).eq('word_id', wordId).maybeSingle();
	return data as DetailsRow | null;
}

/** A word's grammar details, generating and caching them on first request. */
export async function getDictionaryDetails(dialect: string, word: DictionaryWord): Promise<DictionaryDetails> {
	const story = storyExamples(dialect, word);

	let row = await cachedDetailsRow(word.id);
	if (!row) {
		const generated = await generateDetails(dialect, word, story.examples.length);
		const orNull = (s: string) => (s.trim() ? s.trim() : null);
		const translit = (s: string) => orNull(asciiTranslit(s));
		row = {
			pos: generated.pos,
			gender: generated.gender === 'none' ? null : generated.gender,
			plural_arabic: orNull(generated.pluralArabic),
			plural_transliteration: translit(generated.pluralTransliteration),
			root: orNull(generated.root),
			present_arabic: orNull(generated.presentArabic),
			present_transliteration: translit(generated.presentTransliteration),
			examples: generated.examples
				.slice(0, 2)
				.map((ex) => ({ ...ex, transliteration: asciiTranslit(ex.transliteration) }))
		};
		const { error } = await admin.from('word_details').upsert({ word_id: word.id, ...row });
		if (error) console.error('[dictionary] could not cache word_details:', error.message);
		// The cached entry page was built without details; rebuild it on the next view.
		else if (word.slug) await dictionaryEntryCache.delete(dictionaryEntryCacheKey(dialect, word.slug)).catch(() => {});
	}

	return toDetails(dialect, word, row);
}

function toDetails(dialect: string, word: DictionaryWord, row: DetailsRow): DictionaryDetails {
	const story = storyExamples(dialect, word);
	const links = { conjugationSlug: conjugationSlugFor(dialect, word), wordPageSlug: story.slug };
	return {
		pos: row.pos,
		gender: row.gender,
		pluralArabic: row.plural_arabic,
		pluralTransliteration: row.plural_transliteration,
		root: row.root,
		presentArabic: row.present_arabic,
		presentTransliteration: row.present_transliteration,
		// Real story sentences first, then generated ones to make up two.
		examples: [...story.examples, ...(row.examples ?? [])].slice(0, 2),
		...links
	};
}
