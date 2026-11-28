import type { RequestHandler } from './$types';
import { dictionarySitemapEntries } from '$lib/server/dictionary';

const BASE_URL = 'https://www.parallel-arabic.com';

/**
 * Dictionary entries live in their own sitemap: there are ~20k of them, read
 * from the word table, and keeping them out of /sitemap.xml keeps that one
 * small and fast. Listed in robots.txt.
 */
export const GET: RequestHandler = async () => {
	const entries = await dictionarySitemapEntries();
	const urls = entries.map(
		({ dialect, id }) => `
  <url>
    <loc>${BASE_URL}/dictionary/${dialect}/${encodeURIComponent(id)}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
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
