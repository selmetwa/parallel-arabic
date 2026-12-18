import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	dictionaryEntryCache,
	dictionaryEntryCacheKey,
	getDictionaryEntry,
	sameRootWords,
	slugsForIds,
	topicNeighbours,
	type DictionaryDetails,
	type DictionaryWord
} from '$lib/server/dictionary';
import { dialectWordGroupForWord } from '$lib/server/dialect-words';
import { categoryLabel, dictionaryHref, isUuid, topicSlug } from '$lib/data/dictionary';
import { formatDialectName } from '$lib/utils/seo';

// Entries are public and change rarely, and crawlers hit them hard: keep each
// page's data cached so repeat visits make no database calls.
const ENTRY_TTL = 24 * 60 * 60;

type EntryPage = Awaited<ReturnType<typeof buildEntry>>;

export const load: PageServerLoad = async ({ params }) => {
	const key = dictionaryEntryCacheKey(params.dialect, params.slug);
	const cached = (await dictionaryEntryCache.get(key).catch(() => null)) as EntryPage | null;
	if (cached) return cached;

	const entry = await getDictionaryEntry(params.dialect, params.slug);
	if (!entry) throw error(404, 'Word not found');
	// Entries used to live at their word id.
	if (isUuid(params.slug) && entry.word.slug) redirect(301, dictionaryHref(params.dialect, entry.word));

	const page = await buildEntry(params.dialect, entry.word, entry.details);
	if (entry.word.slug === params.slug)
		await dictionaryEntryCache.set(key, page, { ttl: ENTRY_TTL, name: 'dictionary-entry' }).catch(() => {});
	return page;
};

async function buildEntry(dialect: string, word: DictionaryWord, details: DictionaryDetails | null) {
	const dialectName = formatDialectName(dialect);
	const group = dialectWordGroupForWord(dialect, word.id);
	const others = group ? group.entries.filter((e) => e.dialect !== dialect) : [];

	const [neighbours, slugs, sameRoot] = await Promise.all([
		topicNeighbours(dialect, word),
		slugsForIds(others.map((e) => e.id)),
		details?.root ? sameRootWords(dialect, word, details.root) : []
	]);

	return {
		dialect,
		word,
		details,
		topic: word.category ? { slug: topicSlug(word.category), label: categoryLabel(word.category) } : null,
		neighbours,
		sameRoot,
		otherDialects: group
			? {
					slug: group.slug,
					entries: others.map((e) => ({ ...e, href: dictionaryHref(e.dialect, { id: e.id, slug: slugs.get(e.id) ?? null }) }))
				}
			: null,
		seo: {
			title: `${word.english} in ${dialectName}: ${word.arabic} | Parallel Arabic Dictionary`,
			description: `How to say "${word.english}" in ${dialectName}: ${word.arabic} (${word.transliteration}), with audio, grammar and example sentences.`
		}
	};
}
