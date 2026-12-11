import type { RequestHandler } from './$types';
import { VERB_DIALECTS } from '$lib/data/verb-conjugations/manifest';

const BASE_URL = 'https://www.parallel-arabic.com';

/**
 * Dictionary sitemaps, one per dialect (/sitemap-dictionary/{dialect}.xml), so
 * Search Console reports indexing per dialect. Listed in robots.txt.
 */
export const GET: RequestHandler = async () => {
	const sitemaps = VERB_DIALECTS.map(
		(dialect) => `
  <sitemap>
    <loc>${BASE_URL}/sitemap-dictionary/${dialect}.xml</loc>
  </sitemap>`
	);

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps.join('')}
</sitemapindex>`,
		{
			headers: {
				'Content-Type': 'application/xml',
				'Cache-Control': 'public, max-age=86400'
			}
		}
	);
};
