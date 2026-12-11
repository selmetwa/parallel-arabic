/** Dictionary shapes and labels shared by the server and the pages. */

export interface DictionaryWord {
	id: string;
	/** The URL segment, when the word has one (scripts/backfill-word-slugs.ts). */
	slug: string | null;
	arabic: string;
	english: string;
	transliteration: string;
	category: string | null;
	audioUrl: string | null;
}

export interface DictionaryExample {
	arabic: string;
	transliteration: string;
	english: string;
}

export interface DictionaryDetails {
	pos: string | null;
	gender: string | null;
	pluralArabic: string | null;
	pluralTransliteration: string | null;
	root: string | null;
	presentArabic: string | null;
	presentTransliteration: string | null;
	examples: DictionaryExample[];
	/** Links into the rest of the app, when the word has them. */
	conjugationSlug: string | null;
	wordPageSlug: string | null;
}

/** "food_and_drink_2" → "Food and drink". */
export function categoryLabel(category: string): string {
	// The catch-all bucket some word lists were imported under.
	if (category === 'all') return 'Everyday words';
	const text = category.replace(/_\d+$/, '').replace(/__and__/g, ' & ').replace(/__/g, ' & ').replace(/_/g, ' ').trim();
	return text.charAt(0).toUpperCase() + text.slice(1);
}

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/**
 * The topic page a category belongs to. Categories that differ only by a
 * numeric suffix ("media", "media_2") share one: "media".
 */
export function topicSlug(category: string): string {
	return slugify(categoryLabel(category)) || 'other';
}

/** Where a dictionary entry lives: its slug, or its id until it has one. */
export function dictionaryHref(dialect: string, word: { id: string; slug: string | null }): string {
	return `/dictionary/${dialect}/${word.slug ?? word.id}`;
}

export function isUuid(text: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text);
}

/**
 * The word table also holds notes and whole example sentences; the dictionary
 * lists words and short phrases only.
 */
export function isDictionaryRow(row: { arabic_word: string | null; english_word: string | null }): boolean {
	const arabic = row.arabic_word?.trim();
	const english = row.english_word?.trim();
	if (!arabic || !english || english.length > 80) return false;
	if (/[?؟.!]$/.test(arabic) || arabic.split(/\s+/).length > 3) return false;
	return /[؀-ۿ]/.test(arabic);
}

// The word table's transliterations use IPA-style letters (ɧ, ʔ, ā), and the
// model sometimes copies them. Map them to the app's 3/7/2 style.
const TRANSLIT_MAP: [RegExp, string][] = [
	[/ɧ|ḥ/g, '7'],
	[/ʔ|ʕ/g, '2'],
	[/ɣ/g, 'gh'],
	[/š/g, 'sh'],
	[/[ȿṣ]/g, 's'],
	[/[ʈṭ]/g, 't'],
	[/[ɖḍ]/g, 'd'],
	[/[ʐẓ]/g, 'z'],
	[/ā/g, 'aa'],
	[/ī/g, 'ii'],
	[/ū/g, 'uu'],
	[/ē/g, 'ee'],
	[/ō/g, 'oo'],
	[/[áàâ]/g, 'a'],
	[/[íì]/g, 'i'],
	[/[úù]/g, 'u'],
	[/[éè]/g, 'e'],
	[/[óò]/g, 'o'],
	[/ə/g, 'e'],
	[/x/g, 'kh']
];

export function asciiTranslit(text: string): string {
	return TRANSLIT_MAP.reduce((t, [re, to]) => t.replace(re, to), text.replace(/\[[^\]]*\]/g, ''))
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * A word's URL segment before collisions are numbered: the first English sense
 * then the transliteration, "book-kitaab". The English carries the search
 * term; the transliteration tells apart words that share a gloss.
 */
export function dictionarySlugBase(english: string, transliteration: string): string {
	const sense = english
		.toLowerCase()
		.replace(/\(.*?\)|\[.*?\]/g, ' ')
		.split(/[,;/]/)[0]
		.replace(/^\s*to\s+/, '');
	const englishPart = slugify(sense).split('-').filter(Boolean).slice(0, 6).join('-');
	const translitPart = slugify(asciiTranslit(transliteration).split(/[,;/(]/)[0])
		.split('-')
		.slice(0, 4)
		.join('-');
	return [englishPart, translitPart].filter(Boolean).join('-') || 'word';
}
