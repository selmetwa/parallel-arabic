import { error } from '@sveltejs/kit';
import type { Config } from '@sveltejs/adapter-vercel';
import type { PageServerLoad } from './$types';
import { getDialectWordGroup, relatedDialectWords, type DialectWordGroup } from '$lib/server/dialect-words';
import { slugsForIds } from '$lib/server/dictionary';
import { DIALECT_SHORT, phraseHubMeta, resolveStructuredData } from '$lib/utils/seo';
import { shortForHowToSay, withShortVideo } from '$lib/data/shorts';
import { PHRASE_DIALECTS, PHRASE_SEEDS } from '$lib/constants/phrase-seeds';
import { phraseAcrossDialects } from '$lib/data/phrases/manifest';
import { HUB_GUIDES } from '$lib/data/phrases/hub-guides';

// Rendered on first request and cached until the next deploy, instead of
// prerendering 1,600+ pages into the build output.
export const config: Config = { isr: { expiration: false } };

// The generic "in Arabic" search is answered by Standard Arabic first.
const HUB_ORDER = ['fusha', ...PHRASE_DIALECTS.filter((d) => d !== 'fusha')];

/** Word entries with the dictionary slug each one links to. */
async function withDictionarySlugs(found: DialectWordGroup) {
	const slugs = await slugsForIds(found.entries.map((entry) => entry.id));
	return {
		...found,
		entries: found.entries.map((entry) => ({ ...entry, slug: slugs.get(entry.id) ?? null }))
	};
}

export const load: PageServerLoad = async ({ params, url }) => {
	const short = shortForHowToSay(params.slug);
	const seed = PHRASE_SEEDS.find((s) => s.slug === params.slug);
	const phrases = seed ? phraseAcrossDialects(seed.slug, HUB_ORDER) : [];

	// A phrase from the phrasebook: one hub across every dialect. Two slugs
	// (coffee, family) are also word groups; the hub keeps those cards too.
	if (seed && phrases.length) {
		const found = getDialectWordGroup(params.slug);
		const english = phrases[0].english;
		const page = {
			kind: 'phrase' as const,
			slug: seed.slug,
			english,
			phrases: phrases.map((p) => ({
				dialect: p.dialect,
				arabic: p.arabic,
				arabicPlain: p.arabicPlain,
				transliteration: p.transliteration,
				literal: p.literal,
				// The first sentence is enough here; the dialect page has the rest.
				usage: p.usage.split(/(?<=[.!?])\s/)[0],
				// "How do I reply?" is the next thing people search, so the hub compares the replies too.
				responses: p.responses.slice(0, 2)
			})),
			guide: HUB_GUIDES[seed.slug] ?? null,
			wordGroup: found ? await withDictionarySlugs(found) : null,
			otherPhrases: PHRASE_SEEDS.filter((s) => s.slug !== seed.slug).map((s) => ({
				slug: s.slug,
				english: s.english
			})),
			seo: phraseHubMeta(english, phrases),
			breadcrumbTrail: [
				{ name: 'Home', path: '/' },
				{ name: 'Arabic dialects compared', path: '/arabic-dialects' },
				{ name: 'How to say it in Arabic', path: '/how-to-say' },
				{ name: english, path: `/how-to-say/${seed.slug}` }
			]
		};
		if (!short) return { ...page, short: null };
		return { ...page, short, structuredData: withShortVideo(resolveStructuredData(url.pathname, page), short) };
	}

	const found = getDialectWordGroup(params.slug);
	if (!found) throw error(404, 'Word not found');
	const group = await withDictionarySlugs(found);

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
		kind: 'word' as const,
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
	if (!short) return { ...page, short: null };
	return { ...page, short, structuredData: withShortVideo(resolveStructuredData(url.pathname, page), short) };
};
