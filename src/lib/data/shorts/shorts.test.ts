import { describe, expect, it, vi } from 'vitest';
import type { Short } from './types';

const short = (id: string, kind: Short['kind'], dialect: string | null, extra: Partial<Short> = {}): Short => ({
	id,
	kind,
	dialect,
	title: id,
	description: '',
	src: `https://cdn/web/${id}.mp4`,
	poster: `https://cdn/poster/${id}.jpg`,
	durationSec: 14.6,
	uploadDate: '2026-11-29T00:00:00Z',
	learnHref: '/',
	...extra
});

vi.mock('./manifest.json', () => ({
	default: [
		short('phrase-egyptian-arabic-coffee', 'phrase', 'egyptian-arabic', { phraseSlug: 'coffee' }),
		short('phrase-egyptian-arabic-hello', 'phrase', 'egyptian-arabic', { phraseSlug: 'hello' }),
		short('phrase-egyptian-arabic-thanks', 'phrase', 'egyptian-arabic', { phraseSlug: 'thanks' }),
		short('phrase-levantine-coffee', 'phrase', 'levantine', { phraseSlug: 'coffee' }),
		short('root-ktb', 'root', 'fusha', { root: 'ك ت ب' }),
		short('root-drs', 'root', 'fusha'),
		short('compare-very', 'compare', null, { howToSaySlug: 'very' })
	]
}));

const {
	shortForPhrase,
	shortForHowToSay,
	shortForRoot,
	shortForDialectSet,
	shortsFeed,
	shortVideoSitemapTag,
	withShortVideo
} =
	await import('./index');

describe('lookups', () => {
	it('finds a phrase short by dialect and slug', () => {
		expect(shortForPhrase('levantine', 'coffee')?.id).toBe('phrase-levantine-coffee');
		expect(shortForPhrase('darija', 'coffee')).toBeNull();
	});

	it('finds a comparison short by how-to-say slug', () => {
		expect(shortForHowToSay('very')?.id).toBe('compare-very');
		expect(shortForHowToSay('what')).toBeNull();
	});

	it("finds Daily Root's clip by root letters", () => {
		expect(shortForRoot('ك ت ب')?.id).toBe('root-ktb');
		expect(shortForRoot('د ر س')).toBeNull();
	});

	it("finds a Dialect Match set's clip, and none for other items", () => {
		expect(shortForDialectSet('very')?.id).toBe('compare-very');
		expect(shortForDialectSet('room-chair')).toBeNull();
	});
});

describe('shortsFeed', () => {
	it("has the learner's phrases plus every root and comparison, and no other dialect", () => {
		const ids = shortsFeed('egyptian-arabic', '2026-11-29').map((s) => s.id);
		expect(ids).toHaveLength(6);
		expect(ids).not.toContain('phrase-levantine-coffee');
	});

	it('mixes formats: two phrases, then a root, then a comparison', () => {
		const kinds = shortsFeed('egyptian-arabic', '2026-11-29').map((s) => s.kind);
		expect(kinds.slice(0, 4)).toEqual(['phrase', 'phrase', 'root', 'compare']);
	});

	it('is the same all day and differs between days', () => {
		const a = shortsFeed('egyptian-arabic', '2026-11-29').map((s) => s.id);
		expect(shortsFeed('egyptian-arabic', '2026-11-29').map((s) => s.id)).toEqual(a);
		const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((d) =>
			shortsFeed('egyptian-arabic', d)
				.map((s) => s.id)
				.join()
		);
		expect(days.some((d) => d !== a.join())).toBe(true);
	});
});

describe('withShortVideo', () => {
	it("keeps the page's own markup and adds a VideoObject", () => {
		const base = { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Coffee' };
		const result = withShortVideo(base, shortForPhrase('egyptian-arabic', 'coffee')!);
		expect(result['@graph']).toHaveLength(2);
		expect(result['@graph'][0]).toEqual({ '@type': 'WebPage', name: 'Coffee' });
		expect(result['@graph'][1]).toMatchObject({ '@type': 'VideoObject', duration: 'PT15S' });
	});

	it('extends an existing @graph', () => {
		const base = { '@context': 'https://schema.org', '@graph': [{ '@type': 'A' }, { '@type': 'B' }] };
		expect(withShortVideo(base, shortForHowToSay('very')!)['@graph']).toHaveLength(3);
	});
});

describe('shortVideoSitemapTag', () => {
	it('writes the video sitemap fields, escaped', () => {
		const tag = shortVideoSitemapTag({
			...shortForHowToSay('very')!,
			title: '"very" in 7 dialects',
			description: 'Egyptian & Levantine'
		});
		expect(tag).toContain('<video:title>&quot;very&quot; in 7 dialects</video:title>');
		expect(tag).toContain('<video:description>Egyptian &amp; Levantine</video:description>');
		expect(tag).toContain('<video:content_loc>https://cdn/web/compare-very.mp4</video:content_loc>');
		expect(tag).toContain('<video:duration>15</video:duration>');
		expect(tag).toContain('<video:publication_date>2026-11-29T00:00:00Z</video:publication_date>');
	});
});
