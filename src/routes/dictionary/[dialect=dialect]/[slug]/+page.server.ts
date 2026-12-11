import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	getCachedDictionaryDetails,
	getDictionaryEntry,
	sameRootWords,
	slugsForIds,
	topicNeighbours
} from '$lib/server/dictionary';
import { dialectWordGroupForWord } from '$lib/server/dialect-words';
import { categoryLabel, dictionaryHref, isUuid, topicSlug } from '$lib/data/dictionary';
import { formatDialectName } from '$lib/utils/seo';

export const load: PageServerLoad = async ({ params }) => {
	const word = await getDictionaryEntry(params.dialect, params.slug);
	if (!word) throw error(404, 'Word not found');
	// Entries used to live at their word id.
	if (isUuid(params.slug) && word.slug) redirect(301, dictionaryHref(params.dialect, word));

	const dialectName = formatDialectName(params.dialect);
	const group = dialectWordGroupForWord(params.dialect, word.id);
	const others = group ? group.entries.filter((e) => e.dialect !== params.dialect) : [];

	const [details, neighbours, slugs] = await Promise.all([
		getCachedDictionaryDetails(params.dialect, word),
		topicNeighbours(params.dialect, word),
		slugsForIds(others.map((e) => e.id))
	]);
	const sameRoot = details?.root ? await sameRootWords(params.dialect, word, details.root) : [];

	return {
		dialect: params.dialect,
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
};
