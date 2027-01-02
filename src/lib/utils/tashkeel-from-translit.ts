/**
 * Add tashkeel to unvowelled Arabic by copying the vowels out of its
 * transliteration: "kaysqet" + كيسقط → كَيْسْقِطْ.
 *
 * Letters are aligned one by one against the transliteration. A short vowel
 * after a consonant becomes its harakah, no vowel becomes sukun, a doubled
 * consonant becomes shadda. If the two don't line up the word is left as
 * written, so nothing is ever invented.
 */

const FATHA = '\u064E';
const KASRA = '\u0650';
const DAMMA = '\u064F';
const SUKUN = '\u0652';
const SHADDA = '\u0651';

/** Short vowels or tanween: text with these is already vowelled and left alone. */
const HAS_VOWELS = /[\u064B-\u0650]/;
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g;
const IS_MARK = /[\u064B-\u0652]/;
const ARABIC_LETTER = /[\u0621-\u064A\u0671-\u06D3]/;
const AROUND_WORD = /^([^\u0621-\u06D3]*)([\s\S]*?)([^\u0621-\u06D3]*)$/;

/** How each consonant can be spelled in our transliterations. Longest first. */
const CONSONANTS: Record<string, string[]> = {
	ب: ['b', 'p'],
	ت: ['t'],
	ث: ['th', 't', 's'],
	ج: ['dj', 'zh', 'j', 'g', 'y'],
	ح: ['7', 'h'],
	خ: ['kh', '5', 'x'],
	د: ['d'],
	ذ: ['dh', 'th', 'd', 'z'],
	ر: ['r'],
	ز: ['z'],
	س: ['s'],
	ش: ['sh', 'ch'],
	ص: ['s', '9'],
	ض: ['dh', 'd'],
	ط: ['t', '6'],
	ظ: ['dh', 'th', 'z', 'd'],
	ع: ['3', "'"],
	غ: ['gh', '8', 'r'],
	ف: ['f', 'v'],
	ق: ['q', '2', 'g', '9', 'k', "'"],
	ك: ['ch', 'k', 'g'],
	ل: ['l'],
	م: ['m'],
	ن: ['n'],
	ه: ['h'],
	ء: ['2', "'", ''],
	أ: ['2', "'", ''],
	إ: ['2', "'", ''],
	ؤ: ['2', "'", ''],
	ئ: ['2', "'", 'y', ''],
	گ: ['g'],
	ڤ: ['v'],
	چ: ['tsh', 'ch'],
	پ: ['p']
};

/** Long-vowel letters: the spellings that use them as a vowel, and as a consonant. */
const LONG: Record<string, { vowel: string[]; consonant: string[]; mark: string }> = {
	ا: { vowel: ['aa', 'a', 'e', 'i', 'o', 'u', ''], consonant: [], mark: FATHA },
	ى: { vowel: ['aa', 'a', 'e', 'i', ''], consonant: [], mark: FATHA },
	و: { vowel: ['oo', 'ou', 'uu', 'o', 'u'], consonant: ['w'], mark: DAMMA },
	ي: { vowel: ['ee', 'ii', 'i', 'e', 'ei', 'ai', 'ay'], consonant: ['y'], mark: KASRA }
};

const TA_MARBUTA = ['at', 'et', 'ah', 'eh', 'it', 'a', 'e', 'i', 't', ''];
const MADDA = ['2aa', 'aa', '2a', 'a'];

type Step = { text: string; asVowel: boolean } | null;

function vowelMark(v: string): string {
	if (v[0] === 'a') return FATHA;
	if (v[0] === 'i' || v[0] === 'e') return KASRA;
	return DAMMA; // o, u
}

function leadingVowels(tr: string, from: number): string {
	return /^[aeiou]*/.exec(tr.slice(from))![0];
}

function alignWord(word: string, tr: string): string | null {
	const letters = [...word];
	const memo = new Map<number, Step>();

	function go(i: number, j: number): Step {
		if (i === letters.length) return j === tr.length ? { text: '', asVowel: false } : null;
		const key = i * 4096 + j;
		if (memo.has(key)) return memo.get(key)!;
		const result = step(i, j);
		memo.set(key, result);
		return result;
	}

	/** Consonant at i spelled `c` at j: try with shadda first, then each vowel run, longest first. */
	function consonant(i: number, j: number, c: string): Step {
		const letter = letters[i];
		const after = j + c.length;
		const doubled = c !== '' && tr.startsWith(c, after);
		for (const k of doubled ? [after + c.length, after] : [after]) {
			const vowels = leadingVowels(tr, k);
			for (let cut = vowels.length; cut >= 0; cut--) {
				const rest = go(i + 1, k + cut);
				if (!rest) continue;
				let mark = k !== after ? SHADDA : '';
				const next = letters[i + 1];
				if (cut > 0) mark += vowelMark(vowels);
				else if (rest.asVowel && next in LONG) mark += LONG[next].mark;
				else if (rest.asVowel && (next === 'ة' || next === 'ه')) mark += FATHA;
				else if (!(rest.asVowel && next === 'آ')) mark += SUKUN;
				return { text: letter + mark + rest.text, asVowel: false };
			}
		}
		return null;
	}

	function step(i: number, j: number): Step {
		const letter = letters[i];
		const long = LONG[letter];
		if (long) {
			for (const v of long.vowel) {
				if (!tr.startsWith(v, j)) continue;
				const rest = go(i + 1, j + v.length);
				if (rest) return { text: letter + rest.text, asVowel: true };
			}
			for (const c of long.consonant) {
				if (!tr.startsWith(c, j)) continue;
				const hit = consonant(i, j, c);
				if (hit) return hit;
			}
			return null;
		}
		if (letter === 'ة' || letter === 'آ') {
			for (const v of letter === 'ة' ? TA_MARBUTA : MADDA) {
				if (!tr.startsWith(v, j)) continue;
				const rest = go(i + 1, j + v.length);
				if (rest) return { text: letter + rest.text, asVowel: true };
			}
			return null;
		}
		for (const c of CONSONANTS[letter] ?? []) {
			if (!tr.startsWith(c, j)) continue;
			const hit = consonant(i, j, c);
			if (hit) return hit;
		}
		// Pronoun -ه after a vowel is often silent: 3andu = عنده.
		if (letter === 'ه' && i === letters.length - 1 && j === tr.length && /[aeiou]/.test(tr[j - 1] ?? '')) {
			return { text: letter, asVowel: true };
		}
		return null;
	}

	return go(0, 0)?.text ?? null;
}

/** One Arabic word (no punctuation) against one transliterated word. */
function diacritizeWord(word: string, tr: string): string | null {
	if (word.startsWith('ال') && word.length > 2) {
		const rest = word.slice(2);
		for (const pre of ['el', 'il', 'al', 'l']) {
			if (!tr.startsWith(pre)) continue;
			const hit = alignWord(rest, tr.slice(pre.length));
			if (hit) return 'ال' + SUKUN + hit;
		}
		// Sun letters: es-salam, ech-chams — the doubled consonant carries the shadda.
		for (const pre of ['e', 'a', 'i']) {
			if (!tr.startsWith(pre)) continue;
			const hit = alignWord(rest, tr.slice(pre.length));
			if (hit?.[1] === SHADDA) return 'ال' + hit;
		}
	}
	return alignWord(word, tr);
}

/** Align the words with no spaces at all, then split them back: "ما بتربطيش" + "mabtorbotiish". */
function alignJoined(words: string[], trWords: string[]): string[] | null {
	const hit = alignWord(words.join(''), trWords.join(''));
	if (!hit) return null;
	const out: string[] = [];
	let pos = 0;
	for (const word of words) {
		let end = pos;
		for (let seen = 0; seen < word.length; end++) if (!IS_MARK.test(hit[end])) seen++;
		while (end < hit.length && IS_MARK.test(hit[end])) end++;
		out.push(hit.slice(pos, end));
		pos = end;
	}
	return out;
}

function normalizeTranslit(tr: string): string[] {
	return tr
		.toLowerCase()
		.replace(/[ʔɂ]/g, '2')
		.replace(/ʕ/g, '3')
		.replace(/[’‘`ʼ]/g, "'")
		.replace(/ā/g, 'aa')
		.replace(/[īē]/g, 'ii')
		.replace(/[ūō]/g, 'uu')
		.replace(/[éè]/g, 'e')
		.replace(/ḥ/g, '7')
		.replace(/ʈ/g, 't')
		.replace(/ʐ/g, 'z')
		.replace(/ɖ/g, 'd')
		.replace(/ʂ/g, 's')
		.replace(/-/g, '')
		.split(/\s+/)
		.map((w) => w.replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, ''))
		.filter(Boolean);
}

/**
 * Arabic with tashkeel taken from its transliteration. Returns the input
 * unchanged when it already has vowels or when the words don't line up.
 * Words that fail to align on their own are left plain.
 */
export function tashkeelFromTranslit(arabic: string, transliteration?: string | null): string {
	if (!arabic || !transliteration || HAS_VOWELS.test(arabic)) return arabic;
	const parts = arabic.replace(MARKS, '').split(/(\s+)/);
	let trWords = normalizeTranslit(transliteration);
	// Punctuation (، ؟ .) around each word stays outside the alignment.
	const split = parts.map((part) => (ARABIC_LETTER.test(part) ? AROUND_WORD.exec(part)!.slice(1) : null));
	const cores = split.flatMap((p) => (p ? [p[1]] : []));

	// "and" is joined to the next word in Arabic but often not in the transliteration: "w mineen" = ومنين.
	if (cores.length < trWords.length) trWords = trWords.join(' ').replace(/(^| )(w|u|we|wa) (?=\S)/g, '$1$2').split(' ');

	let aligned: (string | null)[];
	if (cores.length === trWords.length) {
		aligned = cores.map((core, i) => diacritizeWord(core, trWords[i]));
	} else {
		const joined = alignJoined(cores, trWords);
		if (!joined) return arabic;
		aligned = joined;
	}

	let w = 0;
	return parts
		.map((part, i) => {
			const pieces = split[i];
			if (!pieces) return part;
			const hit = aligned[w++];
			return hit ? pieces[0] + hit + pieces[2] : part;
		})
		.join('');
}

/** Letters that are commonly swapped for one another in informal spelling. */
function looseLetter(ch: string): string {
	if (ch === 'ى') return 'ي';
	if (ch === 'ة') return 'ه';
	if ('أإآٱ'.includes(ch)) return 'ا';
	if (ch === 'ؤ') return 'و';
	if (ch === 'ئ') return 'ي';
	return ch;
}

/**
 * Put the marks from `vowelled` onto the letters of `original`, so the text
 * shown is exactly what was written. The two must have the same letters,
 * allowing for ى/ي, ة/ه and hamza-seat spelling swaps; punctuation and spaces
 * are ignored. Returns null if the letters don't line up.
 */
export function transplantTashkeel(original: string, vowelled: string): string | null {
	const source: { letter: string; marks: string }[] = [];
	for (const ch of vowelled) {
		if (IS_MARK.test(ch)) {
			if (source.length) source[source.length - 1].marks += ch;
		} else if (ARABIC_LETTER.test(ch)) {
			source.push({ letter: looseLetter(ch), marks: '' });
		}
	}
	let i = 0;
	let out = '';
	for (const ch of original.replace(MARKS, '')) {
		if (!ARABIC_LETTER.test(ch)) {
			out += ch;
			continue;
		}
		const src = source[i++];
		if (!src || src.letter !== looseLetter(ch)) return null;
		out += ch + src.marks;
	}
	return i === source.length ? out : null;
}

/**
 * Marks that come out wrong: a hamza with no vowel (وأنت against "we enta" → وِإْنْتَ),
 * ي with a sukun after a consonant or a kasra ("seedy" → سِيدْيْ, "weyn" → وِيْنْ), and a
 * final kasra, which turns "inte" into the word for a woman.
 */
const MISREAD = /[أإ]\u0652|[\u0652\u0650]ي\u0652|\u0650[^\u0621-\u06D3]*$/;

/**
 * `arabic` with every vowel marked, word by word: from the transliteration, where
 * the model writes the dialect's own vowels, and otherwise from the model's
 * voweled copy, which slips into formal ones (مِنَيْن for "mineen"). Words with ال
 * keep the copy's marks, since it has the sun letters right. What a voice should
 * read, since it guesses the vowels that aren't written.
 */
export function withTashkeel(arabic: string, vowelled: string | null | undefined, transliteration?: string | null): string {
	const plain = arabic.replace(MARKS, '');
	const heard = tashkeelFromTranslit(plain, transliteration);
	const copy = vowelled && transplantTashkeel(arabic, vowelled);
	if (!copy) return heard;
	const copyWords = copy.split(/(\s+)/);
	const toWoman = /\b2?[ie]nti\b/i.test(transliteration ?? '');
	return heard
		.split(/(\s+)/)
		.map((word, i) => (HAS_VOWELS.test(word) && !MISREAD.test(word) && !/^[^\u0621-\u06D3]*ال/.test(word) ? word : copyWords[i]))
		.join('')
		// Left without an ending, a voice says "init" for "you".
		.replace(/([إا]\u0650?ن)\u0652?ت(?![\u0621-\u06D3])/g, toWoman ? '$&' : '$1\u0652ت\u064E');
}

/** What to ask a model for in an "arabicTashkeel" field. */
export const TASHKEEL_FIELD =
	'the same text as "arabic", letter for letter, with tashkeel on every word. Mark the vowels the way the dialect is really spoken, matching your transliteration, and never add formal case endings (no tanween or final short vowel that people don\'t say). A voice reads this aloud';
