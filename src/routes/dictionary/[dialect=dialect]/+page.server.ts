import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { dialectWordList, dictionaryTopics, searchDictionary } from '$lib/server/dictionary';
import { topicSlug } from '$lib/data/dictionary';
import { formatDialectName } from '$lib/utils/seo';

const COMMON_WORDS = 48;

export const load: PageServerLoad = async ({ params, url }) => {
	const q = url.searchParams.get('q')?.trim() ?? '';
	// Topics used to be a query parameter; they have their own pages now.
	const category = url.searchParams.get('category');
	if (category) redirect(301, `/dictionary/${params.dialect}/topic/${topicSlug(category)}`);

	const [topics, words, results] = await Promise.all([
		dictionaryTopics(params.dialect),
		dialectWordList(params.dialect),
		q ? searchDictionary(params.dialect, q) : Promise.resolve([])
	]);

	const dialectName = formatDialectName(params.dialect);
	return {
		dialect: params.dialect,
		q,
		topics,
		common: [...words].sort((a, b) => b.frequency - a.frequency).slice(0, COMMON_WORDS),
		results,
		seo: {
			title: `${dialectName} Dictionary - English to Arabic with Audio | Parallel Arabic`,
			description: `Look up any word in ${dialectName}: search in English, Arabic or transliteration, with gender, plurals, roots, audio and example sentences.`,
			// Search result pages are thin duplicates of the dictionary itself.
			noindex: Boolean(q)
		}
	};
};
