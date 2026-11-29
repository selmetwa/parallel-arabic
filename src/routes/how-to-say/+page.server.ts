import type { PageServerLoad } from './$types';
import { dialectWordIndex } from '$lib/server/dialect-words';

export const prerender = true;

export const load: PageServerLoad = async () => {
	const words = dialectWordIndex();
	return {
		words,
		seo: {
			title: 'How to Say It in Arabic: Words Across Every Dialect | Parallel Arabic',
			description: `${words.length.toLocaleString('en-US')} everyday words in Egyptian, Levantine, Moroccan, Gulf, Iraqi and Saudi Arabic and MSA, side by side with audio.`
		},
		breadcrumbTrail: [
			{ name: 'Home', path: '/' },
			{ name: 'Arabic dialects compared', path: '/arabic-dialects' },
			{ name: 'How to say it in Arabic', path: '/how-to-say' }
		]
	};
};
