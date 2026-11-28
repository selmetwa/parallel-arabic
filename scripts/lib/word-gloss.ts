/**
 * Gloss matching shared by the scripts that line words up across dialects.
 * Kept free of the SvelteKit Supabase client so plain `tsx` scripts can use it.
 */

/** Glosses are matched whole: "to put" must not pick up "to put on". */
export function glossKey(english: string | null | undefined): string {
	return (english ?? '').trim().toLowerCase();
}

/**
 * Rows carry their plural in brackets — "مِشْكْلِة (مشاكِل)" — and a few carry
 * slot markers or footnote stars ("كْتير__", "امرأة*"). All noise in a comparison.
 */
export function headword(text: string | null | undefined): string {
	return (text ?? '')
		.replace(/\s*[([].*$/, '')
		.replace(/\s*[،,].*$/, '')
		.replace(/[_*]/g, '')
		.trim();
}

/**
 * English glosses with more than one meaning, where matching on the gloss
 * pairs the wrong words: "well" found the Fusha for a water well, "light"
 * mixed the colour, the weight and the lamp. Reviewed by hand against a dry
 * run; a word glossed this way simply gets no comparison.
 */
export const AMBIGUOUS_GLOSSES = new Set([
	'light',
	'right',
	'well',
	'dark',
	'straight',
	'field',
	'full',
	'party',
	'parties',
	'hearts',
	'__ enough'
]);
