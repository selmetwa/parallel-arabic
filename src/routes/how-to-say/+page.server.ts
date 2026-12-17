import type { PageServerLoad } from './$types';
import { dialectWordIndex } from '$lib/server/dialect-words';
import { PHRASE_SEEDS } from '$lib/constants/phrase-seeds';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const words = dialectWordIndex();
	return {
		words,
		phrases: PHRASE_SEEDS.map(({ slug, english }) => ({ slug, english })),
		seo: {
			title: 'How to Say It in Arabic: Words Across Every Dialect | Parallel Arabic',
			description: `Everyday phrases and ${words.length.toLocaleString('en-US')} words in Egyptian, Levantine, Moroccan, Gulf, Iraqi, Saudi Arabic and MSA, side by side with audio.`
		},
		breadcrumbTrail: [
			{ name: 'Home', path: '/' },
			{ name: 'Arabic dialects compared', path: '/arabic-dialects' },
			{ name: 'How to say it in Arabic', path: '/how-to-say' }
		]
	};
};
