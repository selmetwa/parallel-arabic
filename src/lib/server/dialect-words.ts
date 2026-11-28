/**
 * "How to say X in Arabic": one English meaning across every dialect that has
 * a word for it. Built from the word table by scripts/build-dialect-words.ts;
 * server-only so the ~1 MB file never ships to the browser.
 */
import groups from '$lib/data/dialect-words/words.json';
import { asciiTranslit } from '$lib/server/dictionary';

export interface DialectWordEntry {
	dialect: string;
	/** word.id, for the dictionary entry link. */
	id: string;
	arabic: string;
	transliteration: string;
	audioUrl: string | null;
}

export interface DialectWordGroup {
	slug: string;
	english: string;
	category: string | null;
	entries: DialectWordEntry[];
}

export interface DialectWordLink {
	slug: string;
	english: string;
}

const ALL: DialectWordGroup[] = (groups as DialectWordGroup[]).map((group) => ({
	...group,
	entries: group.entries.map((entry) => ({ ...entry, transliteration: asciiTranslit(entry.transliteration) }))
}));

const bySlug = new Map(ALL.map((group) => [group.slug, group]));
const byWordId = new Map<string, DialectWordGroup>();
const byGloss = new Map<string, DialectWordGroup>();
for (const group of ALL) {
	byGloss.set(group.english.trim().toLowerCase(), group);
	for (const entry of group.entries) byWordId.set(`${entry.dialect}/${entry.id}`, group);
}

export function dialectWordSlugs(): string[] {
	return ALL.map((group) => group.slug);
}

/** Alphabetical, ignoring leading brackets: "(baseball) cap" files under B. */
export function dialectWordIndex(): DialectWordLink[] {
	const key = (english: string) => english.replace(/^[^a-z0-9]+/i, '');
	return ALL.map(({ slug, english }) => ({ slug, english })).sort((a, b) =>
		key(a.english).localeCompare(key(b.english), 'en', { sensitivity: 'base' })
	);
}

export function getDialectWordGroup(slug: string): DialectWordGroup | undefined {
	return bySlug.get(slug);
}

/** The comparison a dictionary entry belongs to, if it made the cut. */
export function dialectWordGroupForWord(dialect: string, id: string): DialectWordGroup | undefined {
	return byWordId.get(`${dialect}/${id}`);
}

/** Matched on the whole English gloss, the same way the groups were built. */
export function dialectWordGroupForGloss(english: string): DialectWordGroup | undefined {
	return byGloss.get(english.trim().toLowerCase());
}

/** Other meanings in the same topic, for internal links. */
export function relatedDialectWords(group: DialectWordGroup, take = 12): DialectWordLink[] {
	if (!group.category) return [];
	return ALL.filter((other) => other.slug !== group.slug && other.category === group.category)
		.sort((a, b) => b.entries.length - a.entries.length || a.english.localeCompare(b.english))
		.slice(0, take)
		.map(({ slug, english }) => ({ slug, english }));
}
