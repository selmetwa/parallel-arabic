import { error } from '@sveltejs/kit';
import type { Config } from '@sveltejs/adapter-vercel';
import type { PageServerLoad } from './$types';
import { getDialectWordGroup, relatedDialectWords } from '$lib/server/dialect-words';
import { slugsForIds } from '$lib/server/dictionary';
import { DIALECT_SHORT, resolveStructuredData } from '$lib/utils/seo';
import { shortForHowToSay, withShortVideo } from '$lib/data/shorts';

// Rendered on first request and cached until the next deploy, instead of
// prerendering 1,600+ pages into the build output.
export const config: Config = { isr: { expiration: false } };

export const load: PageServerLoad = async ({ params, url }) => {
	const found = getDialectWordGroup(params.slug);
	if (!found) throw error(404, 'Word not found');
	const slugs = await slugsForIds(found.entries.map((entry) => entry.id));
	const group = {
		...found,
		entries: found.entries.map((entry) => ({ ...entry, slug: slugs.get(entry.id) ?? null }))
	};

	// One line per dialect, first word only, for the title and description.
	const firsts = group.entries.filter(
		(entry, i) => group.entries.findIndex((e) => e.dialect === entry.dialect) === i
	);
	const names = firsts.map((entry) => DIALECT_SHORT[entry.dialect] ?? entry.dialect);
	const titleDialects = names.length > 4 ? `${names.slice(0, 3).join(', ')} & more` : names.join(', ');
	const examples = firsts
		.slice(0, 3)
		.map((entry) =>
			entry.transliteration
				? `${entry.arabic} (${entry.transliteration}) in ${DIALECT_SHORT[entry.dialect]}`
				: `${entry.arabic} in ${DIALECT_SHORT[entry.dialect]}`
		)
		.join(', ');

	const heading = group.english.charAt(0).toUpperCase() + group.english.slice(1);

	const page = {
		group,
		related: relatedDialectWords(group),
		seo: {
			title: `"${heading}" in Arabic: ${titleDialects} | Parallel Arabic`,
			description: `How to say "${group.english}" in ${names.length} Arabic dialects: ${examples}${names.length > 3 ? ' and more' : ''}, with audio.`
		},
		breadcrumbTrail: [
			{ name: 'Home', path: '/' },
			{ name: 'Arabic dialects compared', path: '/arabic-dialects' },
			{ name: 'How to say it in Arabic', path: '/how-to-say' },
			{ name: group.english, path: `/how-to-say/${group.slug}` }
		]
	};
	const short = shortForHowToSay(group.slug);
	if (!short) return { ...page, short: null };
	return { ...page, short, structuredData: withShortVideo(resolveStructuredData(url.pathname, page), short) };
};
