/**
 * In Egyptian and (city) Levantine Arabic, ق is said as a glottal stop: قلم is
 * 2alam, واقف is waa2ef. Generated transliterations still slip into the
 * Standard Arabic q, so this rewrites q as 2 in those dialects. In their
 * transliterations a q can only come from a ق, which makes the swap safe;
 * the few words still said with q (the Quran) are left alone. A g for ق
 * (Jordanian bagool) is never touched.
 *
 * Kept free of imports so it can run anywhere content is generated.
 */

export const GLOTTAL_QAF_DIALECTS = ['egyptian-arabic', 'levantine'];

const HARAKAT = /[ً-ٰٟـ]/g;
/** Words said with q even in these dialects. */
const KEEPS_Q = ['قرآن', 'قران'];

const plain = (s: string) => s.replace(HARAKAT, '');
const keepsQ = (arabic: string) => KEEPS_Q.some((w) => plain(arabic).includes(w));
const swap = (t: string) => t.replace(/q/g, '2').replace(/Q/g, '2');

export function hasGlottalQaf(dialect: string | null | undefined): boolean {
	return !!dialect && GLOTTAL_QAF_DIALECTS.includes(dialect);
}

/** The transliteration of `arabic` with ق written 2. Word by word when the two line up. */
export function fixQafPair(arabic: string, transliteration: string): string {
	if (!arabic.includes('ق') || !/q/i.test(transliteration)) return transliteration;
	const ar = arabic.trim().split(/\s+/);
	const tr = transliteration.trim().split(/\s+/);
	if (ar.length === tr.length) {
		return tr.map((t, i) => (ar[i].includes('ق') && !keepsQ(ar[i]) ? swap(t) : t)).join(' ');
	}
	// They don't line up: change it all unless a word that keeps q is somewhere in there.
	return keepsQ(arabic) ? transliteration : swap(transliteration);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const textOf = (v: unknown) => (typeof v === 'string' ? v : isObj(v) && typeof v.text === 'string' ? v.text : null);

/** Field pairs generated content uses for Arabic and its transliteration. */
const PAIRS: [string, string][] = [
	['arabic', 'transliteration'],
	['arabic', 'transliterated'],
	['arabic_word', 'transliterated_word']
];

function fixNode(node: unknown): void {
	if (Array.isArray(node)) {
		node.forEach(fixNode);
		return;
	}
	if (!isObj(node)) return;
	for (const [a, t] of PAIRS) {
		const arabic = textOf(node[a]) ?? textOf(node.arabicTashkeel);
		const tr = node[t];
		if (!arabic) continue;
		if (typeof tr === 'string') node[t] = fixQafPair(arabic, tr);
		else if (isObj(tr) && typeof tr.text === 'string') tr.text = fixQafPair(arabic, tr.text);
	}
	for (const v of Object.values(node)) if (typeof v === 'object') fixNode(v);
}

/**
 * Rewrites every transliteration in generated content (lessons, stories,
 * sentences, word lists: any nesting) for dialects that say ق as a glottal
 * stop. Changes `value` in place and returns it; other dialects are untouched.
 */
export function fixQafTransliterations<T>(value: T, dialect: string | null | undefined): T {
	if (hasGlottalQaf(dialect)) fixNode(value);
	return value;
}
