/**
 * Daily Diary text: Arabic with English (or transliterated) words mixed in.
 *
 * An entry is stored as plain text where each run of English sits in square brackets:
 * "رحت [the market] واشتريت [tomatoes]". The editor shows each bracketed run as a
 * left-to-right chip, so the two directions never fight over spaces and punctuation.
 */

export type Segment = { kind: 'text' | 'english'; text: string };

const BRACKETED = /\[([^[\]\n]+)\]/g;

/** "رحت [the market]" → text "رحت ", english "the market". */
export function parseEntry(body: string): Segment[] {
	const out: Segment[] = [];
	let last = 0;
	for (const m of body.matchAll(BRACKETED)) {
		if (m.index > last) out.push({ kind: 'text', text: body.slice(last, m.index) });
		const english = m[1].trim();
		if (english) out.push({ kind: 'english', text: english });
		last = m.index + m[0].length;
	}
	if (last < body.length) out.push({ kind: 'text', text: body.slice(last) });
	return out;
}

export function serializeEntry(segments: Segment[]): string {
	return segments.map((s) => (s.kind === 'english' ? `[${s.text}]` : s.text)).join('');
}

/**
 * A run of Latin words, with spaces between them kept inside the run. A word needs a letter
 * but may start with a digit, as 3/7/2 transliteration does ("2ana", "3ayez").
 */
const LATIN_WORD = String.raw`[0-9'’-]*[A-Za-z][A-Za-z0-9'’-]*`;
const LATIN_RUN = new RegExp(`${LATIN_WORD}(?: +${LATIN_WORD})*`, 'g');

export const hasLatin = (s: string) => /[A-Za-z]/.test(s);

/**
 * True when the entry is mostly Arabic script (or empty). A Franco (3/7/2) entry is mostly
 * Latin, so it isn't, and its words stay plain text instead of becoming English chips.
 */
export function writtenInArabic(text: string): boolean {
	const arabic = text.match(/[ء-ي]/g)?.length ?? 0;
	const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
	return arabic >= latin;
}

/** Splits plain text so each run of Latin words becomes its own english segment. */
export function splitLatinRuns(text: string): Segment[] {
	const out: Segment[] = [];
	let last = 0;
	for (const m of text.matchAll(LATIN_RUN)) {
		if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
		out.push({ kind: 'english', text: m[0] });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
	return out;
}

/**
 * The standard Arabic PC layout, by physical key (KeyboardEvent.code), so it works
 * whatever layout the learner's own keyboard is set to.
 */
export type ArabicKey = { code: string; label: string; base: string; shift?: string };

export const ARABIC_KEY_ROWS: ArabicKey[][] = [
	[
		{ code: 'KeyQ', label: 'q', base: 'ض', shift: 'َ' },
		{ code: 'KeyW', label: 'w', base: 'ص', shift: 'ً' },
		{ code: 'KeyE', label: 'e', base: 'ث', shift: 'ُ' },
		{ code: 'KeyR', label: 'r', base: 'ق', shift: 'ٌ' },
		{ code: 'KeyT', label: 't', base: 'ف', shift: 'لإ' },
		{ code: 'KeyY', label: 'y', base: 'غ', shift: 'إ' },
		{ code: 'KeyU', label: 'u', base: 'ع' },
		{ code: 'KeyI', label: 'i', base: 'ه' },
		{ code: 'KeyO', label: 'o', base: 'خ' },
		{ code: 'KeyP', label: 'p', base: 'ح' },
		{ code: 'BracketLeft', label: '[', base: 'ج' },
		{ code: 'BracketRight', label: ']', base: 'د' }
	],
	[
		{ code: 'KeyA', label: 'a', base: 'ش', shift: 'ِ' },
		{ code: 'KeyS', label: 's', base: 'س', shift: 'ٍ' },
		{ code: 'KeyD', label: 'd', base: 'ي' },
		{ code: 'KeyF', label: 'f', base: 'ب' },
		{ code: 'KeyG', label: 'g', base: 'ل', shift: 'لأ' },
		{ code: 'KeyH', label: 'h', base: 'ا', shift: 'أ' },
		{ code: 'KeyJ', label: 'j', base: 'ت' },
		{ code: 'KeyK', label: 'k', base: 'ن', shift: '،' },
		{ code: 'KeyL', label: 'l', base: 'م' },
		{ code: 'Semicolon', label: ';', base: 'ك' },
		{ code: 'Quote', label: "'", base: 'ط' }
	],
	[
		{ code: 'KeyZ', label: 'z', base: 'ئ' },
		{ code: 'KeyX', label: 'x', base: 'ء', shift: 'ْ' },
		{ code: 'KeyC', label: 'c', base: 'ؤ' },
		{ code: 'KeyV', label: 'v', base: 'ر' },
		{ code: 'KeyB', label: 'b', base: 'لا', shift: 'لآ' },
		{ code: 'KeyN', label: 'n', base: 'ى', shift: 'آ' },
		{ code: 'KeyM', label: 'm', base: 'ة' },
		{ code: 'Comma', label: ',', base: 'و' },
		{ code: 'Period', label: '.', base: 'ز' },
		{ code: 'Slash', label: '/', base: 'ظ', shift: '؟' },
		{ code: 'Backquote', label: '`', base: 'ذ' }
	]
];

const BY_CODE = new Map(ARABIC_KEY_ROWS.flat().map((k) => [k.code, k]));

/** What a physical key types in Arabic mode, or null to let the browser handle it. */
export function arabicForKey(code: string, shift: boolean): string | null {
	const key = BY_CODE.get(code);
	if (!key) return null;
	return shift ? (key.shift ?? key.base) : key.base;
}

/**
 * Turns every Latin run in the text segments into an english segment and joins
 * english segments that sit next to each other (or with only spaces between), so
 * "the" + " " + "market" becomes one "the market" chip. Keeps every character, so a
 * cursor position counted in characters means the same place before and after.
 */
export function chipify(segments: Segment[]): Segment[] {
	const out: Segment[] = [];
	for (const s of segments.flatMap((s) => (s.kind === 'text' ? splitLatinRuns(s.text) : [s]))) {
		const prev = out.at(-1);
		const beforePrev = out.at(-2);
		if (s.kind === 'english' && prev?.kind === 'english') {
			prev.text += s.text;
		} else if (s.kind === 'english' && prev?.kind === 'text' && /^ +$/.test(prev.text) && beforePrev?.kind === 'english') {
			beforePrev.text += prev.text + s.text;
			out.pop();
		} else if (s.kind === 'text' && prev?.kind === 'text') {
			prev.text += s.text;
		} else {
			out.push({ ...s });
		}
	}
	return out;
}

/** Tashkeel are combining marks: shown on a dotted circle so the key isn't blank. */
export const keyGlyph = (s: string) => (/^[ً-ْ]$/.test(s) ? `◌${s}` : s);
