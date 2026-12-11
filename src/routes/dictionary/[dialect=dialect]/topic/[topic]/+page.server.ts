import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { topicWords } from '$lib/server/dictionary';
import { formatDialectName } from '$lib/utils/seo';

const PER_PAGE = 150;
const BASE_URL = 'https://www.parallel-arabic.com';

/** Every word filed under one topic, as plain links, so crawlers can reach each entry. */
export const load: PageServerLoad = async ({ params, url }) => {
	const listed = await topicWords(params.dialect, params.topic);
	if (!listed) throw error(404, 'Topic not found');

	const pages = Math.ceil(listed.words.length / PER_PAGE);
	const raw = url.searchParams.get('page');
	const page = raw === null ? 1 : Number(raw);
	if (!Number.isInteger(page) || page < 1 || page > pages) throw error(404, 'Page not found');
	const path = `/dictionary/${params.dialect}/topic/${params.topic}`;
	if (raw === '1') redirect(301, path);

	const dialectName = formatDialectName(params.dialect);
	const pageSuffix = page > 1 ? ` (page ${page})` : '';
	return {
		dialect: params.dialect,
		topic: params.topic,
		label: listed.label,
		total: listed.words.length,
		words: listed.words.slice((page - 1) * PER_PAGE, page * PER_PAGE),
		page,
		pages,
		seo: {
			title: `${listed.label} in ${dialectName}: ${listed.words.length} words with audio${pageSuffix} | Parallel Arabic`,
			description: `${listed.label} vocabulary in ${dialectName}: ${listed.words
				.slice(0, 4)
				.map((w) => `${w.english} (${w.arabic})`)
				.join(', ')} and more, each with audio, grammar and examples.`,
			url: `${BASE_URL}${path}${page > 1 ? `?page=${page}` : ''}`
		}
	};
};
