import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getCachedDictionaryDetails, getDictionaryWord } from '$lib/server/dictionary';
import { dialectWordGroupForWord } from '$lib/server/dialect-words';
import { formatDialectName } from '$lib/utils/seo';

export const load: PageServerLoad = async ({ params }) => {
	const word = await getDictionaryWord(params.dialect, params.id);
	if (!word) throw error(404, 'Word not found');

	const dialectName = formatDialectName(params.dialect);
	const group = dialectWordGroupForWord(params.dialect, params.id);
	return {
		dialect: params.dialect,
		word,
		details: await getCachedDictionaryDetails(params.dialect, word),
		otherDialects: group
			? { slug: group.slug, entries: group.entries.filter((e) => e.dialect !== params.dialect) }
			: null,
		seo: {
			title: `${word.english} in ${dialectName}: ${word.arabic} | Parallel Arabic Dictionary`,
			description: `How to say "${word.english}" in ${dialectName}: ${word.arabic} (${word.transliteration}), with audio, grammar and example sentences.`
		}
	};
};
