/**
 * The learning shorts rendered from app data (docs/plans/learning-shorts.md).
 * manifest.json is written by scripts/shorts/upload.ts; the videos live in the
 * public `shorts` Storage bucket.
 */
import manifest from './manifest.json';
import type { Short } from './types';

export type { Short };

const SHORTS = manifest as Short[];
const BASE_URL = 'https://www.parallel-arabic.com';

const byPhrase = new Map(
	SHORTS.filter((s) => s.phraseSlug).map((s) => [`${s.dialect}/${s.phraseSlug}`, s])
);
const byHowToSay = new Map(SHORTS.filter((s) => s.howToSaySlug).map((s) => [s.howToSaySlug!, s]));

export function shortForPhrase(dialect: string, slug: string): Short | null {
	return byPhrase.get(`${dialect}/${slug}`) ?? null;
}

export function shortForHowToSay(slug: string): Short | null {
	return byHowToSay.get(slug) ?? null;
}

const byRoot = new Map(SHORTS.filter((s) => s.root).map((s) => [s.root!, s]));
const byId = new Map(SHORTS.map((s) => [s.id, s]));

/** The root clip for a roots.json root, e.g. "ك ت ب". */
export function shortForRoot(root: string): Short | null {
	return byRoot.get(root) ?? null;
}

/** The comparison clip for a Dialect Match set (sets.json id); other items have none. */
export function shortForDialectSet(setId: string): Short | null {
	return byId.get(`compare-${setId}`) ?? null;
}

/** A small seeded PRNG, so a day's feed is the same on every load. */
function seeded(seed: string): () => number {
	let h = 1779033703 ^ seed.length;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
	return () => {
		h = Math.imul(h ^ (h >>> 16), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		return ((h ^= h >>> 16) >>> 0) / 4294967296;
	};
}

function shuffled<T>(items: T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/**
 * The /watch feed for a learner: their dialect's phrases, with root and
 * dialect-comparison clips mixed in (two phrases, a root, a comparison, …).
 * Shuffled by `day` (YYYY-MM-DD), so it changes daily but not on reload.
 */
export function shortsFeed(dialect: string, day: string): Short[] {
	const random = seeded(`${dialect}/${day}`);
	const queues = [
		shuffled(SHORTS.filter((s) => s.kind === 'phrase' && s.dialect === dialect), random),
		shuffled(SHORTS.filter((s) => s.kind === 'root'), random),
		shuffled(SHORTS.filter((s) => s.kind === 'compare'), random)
	];
	const pattern = [0, 0, 1, 2];
	const feed: Short[] = [];
	for (let i = 0; queues.some((q) => q.length); i++) {
		const queue = queues[pattern[i % pattern.length]];
		const next = queue.shift() ?? queues.find((q) => q.length)!.shift()!;
		feed.push(next);
	}
	return feed;
}

/**
 * A page's usual JSON-LD (from resolveStructuredData) with the short's
 * VideoObject added, for loaders: a loader's structuredData replaces the
 * layout's, so the usual markup has to come along.
 */
export function withShortVideo(base: Record<string, unknown>, short: Short) {
	const { '@context': _context, ...rest } = base;
	const graph = (rest['@graph'] as unknown[] | undefined) ?? [rest];
	return { '@context': 'https://schema.org', '@graph': [...graph, shortVideoObject(short)] };
}

/** VideoObject markup for a short embedded on a page. */
export function shortVideoObject(short: Short) {
	return {
		'@type': 'VideoObject',
		name: short.title,
		description: short.description,
		thumbnailUrl: [short.poster],
		uploadDate: short.uploadDate,
		duration: `PT${Math.round(short.durationSec)}S`,
		contentUrl: short.src,
		inLanguage: 'ar',
		publisher: { '@type': 'Organization', name: 'Parallel Arabic', url: BASE_URL }
	};
}

const xml = (s: string) =>
	s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');

/** A <video:video> entry for the sitemap <url> of the page the short is embedded on. */
export function shortVideoSitemapTag(short: Short): string {
	return `
    <video:video>
      <video:thumbnail_loc>${xml(short.poster)}</video:thumbnail_loc>
      <video:title>${xml(short.title)}</video:title>
      <video:description>${xml(short.description.slice(0, 2048))}</video:description>
      <video:content_loc>${xml(short.src)}</video:content_loc>
      <video:duration>${Math.max(1, Math.round(short.durationSec))}</video:duration>
      <video:publication_date>${short.uploadDate}</video:publication_date>
    </video:video>`;
}
