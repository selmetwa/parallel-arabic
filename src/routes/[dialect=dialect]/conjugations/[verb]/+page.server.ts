import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { VERB_DIALECTS, loadVerb, verbIndexFor } from '$lib/data/verb-conjugations/manifest';
import { dictionaryLinksFor, slugsForIds } from '$lib/server/dictionary';
import { dictionaryHref } from '$lib/data/dictionary';

// Not prerendered: the Vercel adapter adds two routes per prerendered page and
// Vercel caps a deployment at 2048 routes. These ~500 pages would push us over;
// the data is bundled static JSON, so server-rendering them is cheap.

export const load: PageServerLoad = async ({ params }) => {
  const verb = await loadVerb(params.dialect, params.verb);
  if (!verb) {
    throw error(404, `Verb "${params.verb}" not found. Make sure to run npm run generate:conjugations first.`);
  }

  // The same verb in the other dialects — every dialect shares the slugs.
  const otherDialects = VERB_DIALECTS.filter((d) => d !== params.dialect).flatMap((dialect) => {
    const entry = verbIndexFor(dialect).find((v) => v.slug === params.verb);
    if (!entry) return [];
    return [{ dialect, arabic: entry.arabic, transliteration: entry.transliteration }];
  });

  return { verb, dialect: params.dialect, otherDialects, dictionaryHref: await verbDictionaryHref(params.dialect, params.verb) };
};

/** The verb's dictionary entry: the word it was built from, else a match on its Arabic. */
async function verbDictionaryHref(dialect: string, slug: string): Promise<string | null> {
  const entry = verbIndexFor(dialect).find((v) => v.slug === slug);
  if (!entry) return null;
  if (entry.wordId) {
    const slugs = await slugsForIds([entry.wordId]);
    const wordSlug = slugs.get(entry.wordId);
    if (wordSlug) return dictionaryHref(dialect, { id: entry.wordId, slug: wordSlug });
  }
  return (await dictionaryLinksFor(dialect, [entry]))[entry.arabic] ?? null;
}
