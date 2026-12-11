import type { RequestHandler } from './$types';
import { dictionarySitemapPaths } from '$lib/server/dictionary';

const BASE_URL = 'https://www.parallel-arabic.com';

/**
 * One dialect's dictionary: its topic pages and its strongest entries, capped
 * by DICTIONARY_SITEMAP_PER_DIALECT. The rest stay reachable through topic
 * pages and entry links.
 */
export const GET: RequestHandler = async ({ params }) => {
	const paths = await dictionarySitemapPaths(params.dialect);
	const urls = paths.map(
		(path) => `
  <url>
    <loc>${BASE_URL}${encodeURI(path)}</loc>
    <changefreq>monthly</changefreq>
    <priority>${path.includes('/topic/') ? '0.6' : '0.5'}</priority>
  </url>`
	);

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}
</urlset>`,
		{
			headers: {
				'Content-Type': 'application/xml',
				'Cache-Control': 'public, max-age=86400'
			}
		}
	);
};
