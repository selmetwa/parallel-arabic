/**
 * Spelling Arabic for the text-to-speech voice, so it says the dialect.
 *
 * Arabic script doesn't mark dialect: جنيه is spelled the same in Cairo and in
 * Fusha, so the voice reads it the standard way (ج as "j", ق as "q", ث as "th").
 * For Egyptian and Levantine, the voice gets a copy spelled the way people say
 * it; learners still see the normal spelling.
 *
 * - ق → hamza (2ahwa, 2addeish): أ at the start of a word, ء inside it
 * - ث → ت, ذ → د (talata, dahab)
 * - Egyptian only: ج → گ (a hard g: geneh, tallaga). Levantine keeps "j".
 * - Egyptian only: no formal case endings. The voice adds them unless the
 *   spelling rules them out: ة comes out "-atan", a final ه "-ahu", and أخت
 *   "ukhta". So the "a" of ة and ـَه is written ا, and a final consonant gets a
 *   sukun.
 * - Levantine: the same endings, except that ة after a kasra is said "e"
 *   (talbe), which is written ـِه.
 *
 * Darija keeps ق and ج but has no "th" sounds at all: ث → ت, ذ → د, ظ → ض
 * (tlata, dheb, ḍher), whether the word is a learned one or not. It has no
 * formal endings either (see darijaEndings).
 *
 * Iraqi keeps its "th" sounds, and says ض like ظ. Words with a hard g or a "ch"
 * are listed in IRAQI_SPOKEN_WORDS. Only text with tashkeel is changed. Khaleeji
 * works the same way, and its list also has the words where ج is said "y".
 *
 * A few words don't follow the rules: learned words where ث and ذ become s and
 * z, and words that keep the formal q. Those are in SPOKEN_WORDS and, for
 * Egyptian only, EGYPTIAN_S_AND_Z and EGYPTIAN_KEEPS_Q.
 */

import { IRAQI_SPOKEN_WORDS } from './iraqi-spoken-words';
import { KHALEEJI_SPOKEN_WORDS } from './khaleeji-spoken-words';

/** Tashkeel: fathatan to sukun, and the dagger alif. */
const HARAKA = /[ً-ْٰ]/;
const HARAKAT = /[ً-ْٰ]/g;
/** A run of Arabic letters: one word. */
const ARABIC_WORD = /[؀-ۿݐ-ݿ]+/g;

/** Prefixes that can come before a word's first letter: و، ف، ب، ل and ال. */
const PREFIXES = ['وال', 'فال', 'بال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل'];

/**
 * Whole words (without tashkeel or prefixes) the rules get wrong: what the
 * voice should read instead, or `null` to leave the word as written.
 */
const SPOKEN_WORDS: Record<string, string | null> = {
	قرآن: null,
	قران: null,
	// Letter names
	ثاء: null,
	ذال: null,
	قاف: null,
	ثقافة: 'سقافة',
	ثقافي: 'سقافي',
	ثورة: 'سورة',
	مثلا: 'مسلا',
	مثلًا: 'مسلا',
	ثانوي: 'سانوي',
	ذكي: 'زكي',
	ذكية: 'زكية',
	إذا: 'إزا',
	اذا: 'إزا',
	ذلك: 'زلك',
	هذا: 'هزا',
	هذه: 'هزه',
	لذيذ: 'لزيز',
	لذيذة: 'لزيزة'
};

/**
 * Learned words in Egyptian, by how they start (no tashkeel, no prefix). Unlike
 * SPOKEN_WORDS these change letter by letter, so the word keeps its tashkeel.
 */
const EGYPTIAN_S_AND_Z = [
	'ثقاف', 'ثور', 'مثلا', 'مثير', 'ممثل', 'تمثيل', 'أحداث', 'حديث', 'تراث', 'كثاف', 'آثار', 'أثر', 'بتأثر', 'بيأثر', 'هيتأثر', 'تأثير',
	'بث', 'بثق', 'ذات', 'ذاكر', 'أذاكر', 'بذاكر', 'بتذاكر', 'بيذاكر', 'هذاكر', 'مذاكر', 'تذكر', 'تذاكر', 'ذهاب', 'ذوق', 'ذكاء', 'غذائ',
	'مذيع', 'بيذيع', 'كاذب', 'أستاذ', 'إذا', 'تلوث', 'بحث', 'أبحاث', 'استثمار', 'مستثمر', 'ثانوي', 'ثانية', 'بالثانية'
];
const EGYPTIAN_KEEPS_Q = [
	'ثقاف', 'قاهرة', 'مستقبل', 'أعتقد', 'معتقد', 'اقتصاد', 'قيم', 'عريق', 'قدما', 'تسويق', 'قناة', 'بثق',
	'قدرات', 'قانون', 'حقوق', 'قرار', 'قضية', 'نقاش', 'تقديمي', 'قطاع', 'أقترح', 'اقتراح'
];

/** Levantine words the voice only gets right in another spelling. */
const LEVANTINE_WORDS: Record<string, string> = {
	دقيقة: 'دِئيئَه',
	مرحبا: 'مَرْحَبَا',
	أستاذ: 'أُسْتازْ',
	أستاذة: 'أُسْتازِه',
	الأستاذ: 'الأُسْتازْ',
	الأستاذة: 'الأُسْتازِه',
	إنجليزي: 'إِنْگْليزي',
	الظهر: 'الضُّهْرْ',
	نص: 'نُصْ',
	بس: 'بَسْ',
	شعر: 'شَعِرْ',
	عيون: 'عُيونْ',
	حمرا: 'حَمْرَا',
	خالتي: 'خَالْتي',
	عمتي: 'عَمْتِي',
	حقو: 'حَءُّو',
	دوا: 'دَوَا',
	لف: 'لِفْ',
	بيض: 'بَيضْ',
	طيور: 'طُيُورْ',
	رخيص: 'رْخِيصْ',
	جاكيت: 'جاكيتْ',
	قريبة: 'أَريبِه',
	حيوان: 'حَيَوَانْ',
	حل: 'حَلْ',
	محل: 'مَحَلْ',
	بظن: 'بْظُنْ',
	ممل: 'مُمِلْ',
	أقل: 'أَءَلْ',
	أهم: 'أَهَمْ',
	ست: 'سِتْ',
	سوا: 'سَوَا',
	بيخلص: 'بْيِخْلَصْ',
	الشقة: 'الشَّءَّه'
};

/**
 * Learned words in Levantine where ث and ذ become s and z, by how they start.
 */
const LEVANTINE_S_AND_Z = ['ممثل', 'آثار', 'عالآثار', 'تأثير', 'تلوث', 'بحث', 'موثوق', 'تذكر', 'متذكر', 'أساتذ', 'بعتذر'];

/** Whole Levantine lines the voice stumbles on (an extra "h" after a ة, "killa" for kill), spelled out. */
const LEVANTINE_LINES: Record<string, string> = {
	'دَرَجِة سِياحِيِّة': 'دَرَجِ سِياحِيِّه',
	'بِشْتِغِل بِشِرْكِة كْبيرِة': 'بِشْتِغِلْ بِشِرْكِ كْبيرِه',
	'أَلو؟ عِنْدي عَزيمِة إِلَك': 'أَلو؟ عِنْدي عَزيمِ إِلَكْ',
	'وْأَنا بَدّي بِسِّة بِالْبَيْت': 'وْأَنا بَدّي بِسِّ بِالْبَيْتْ',
	'مُهَنْدِسِة وْبَدّي سافِر عَالْيابان': 'مُهَنْدِسِ وْبَدّي سافِرْ عَالْيابانْ',
	'بِعْتِذِر رَح أَعْطيك غُرْفِة تانْيِة عَالْبَحِر': 'بِعْتِزِرْ رَحْ أَعْطيكْ غُرْفِ تانْيِ عَالْبَحِرْ',
	'عَن عيلِة بْتِتْرُك بَيْتا': 'عَنْ عيلِ بْتِتْرُكْ بَيْتا',
	'وْالأَعْراس؟ عِنّا لَيْلِة وِحْدِة': 'وْالأَعْراسْ؟ عِنّا لَيْلِ وِحْدِه',
	'جَرِّب هَالْبَدْلِة بِأَلْف دولار بَسّ': 'جَرِّبْ هَالْبَدْلِ بِأَلْفْ دولارْ بَسْ',
	'عِنْد خَيّي بَدْلِة بِتِلْبَقْلَك': 'عِنْدْ خَيّي بَدْلِ بِتِلْبَءْلَكْ',
	'ما تْحُطّ كِلّ الْبَيْض بِسَلِّة وِحْدِة': 'ما تْحُطّْ كِلّْ الْبَيْضْ بِسَلِّ وِحْدِه',
	'عِنّا مِيِّة أُسْتاذ مِن هَلَّق': 'عِنّا مِيِّتْ أُسْتازْ مِنْ هَلَّءْ',
	'فِنْجان الْقَهْوِة كان بِأَلْف وْهَلَّق بْمِيِّة أَلْف': 'فِنْجانْ الْأَهْوِه كانْ بِأَلْفْ وْهَلَّءْ بْمِيِّتْ أَلْفْ',
	'سِنِة تْلاتِة وْأَرْبْعين': 'سِنْتْ تْلاتِه وْأَرْبْعينْ',
	'كِلّ بَلَد إِلو عاداتو': 'كِلْ بَلَدْ إِلو عاداتو',
	'كِلّ حَجَر إِلو قِصَّة': 'كِلْ حَجَرْ إِلو ءِصَّه',
	'كِلّ ما دَرَسْت أَكْتَر فْهِمْت أَكْتَر': 'كِلْ ما دَرَسْتْ أَكْتَرْ فْهِمْتْ أَكْتَرْ',
	'بْتابِع الأَخْبار كِلّ يوم': 'بْتابِعْ الأَخْبارْ كِلْ يومْ',
	'الأَسْعار عَمْ تِغْلى كِلّ يوم': 'الأَسْعارْ عَمْ تِغْلى كِلْ يومْ',
	'حَتّى نْوَفِّر مَيّ': 'حَتّى نْوَفِّرْ مَيْ',
	'مْنِسْتَعْمْلو حَتّى نْوَفِّر مَيّ': 'مْنِسْتَعْمْلو حَتّى نْوَفِّرْ مَيْ',
	'صَحّ كَتَبِت كِتابي عَضَو الشَّمِع': 'صَحْ كَتَبِتْ كِتابي عَضَوْ الشَّمِعْ',
	'الضِّيَع': 'الضِيَعْ',
	'الْجْديد': 'الِجْديدْ',
	'الشّي': 'إِشّي',
	'حَلّ': 'حَلْ، حَلْ',
	'هاد': 'هادْ'
};

/** The word without tashkeel, and without the longest prefix whose rest is a known word. */
function lookup(word: string): { prefix: string; entry: string | null } | undefined {
	const bare = word.replace(HARAKAT, '');
	if (bare in SPOKEN_WORDS) return { prefix: '', entry: SPOKEN_WORDS[bare] };
	for (const prefix of PREFIXES) {
		const rest = bare.slice(prefix.length);
		if (bare.startsWith(prefix) && rest in SPOKEN_WORDS) {
			return { prefix, entry: SPOKEN_WORDS[rest] };
		}
	}
	return undefined;
}

/** Index where the word proper starts, after any prefix letters (tashkeel ignored). */
function stemStart(word: string): number {
	const bare = word.replace(HARAKAT, '');
	const prefix = PREFIXES.find((p) => bare.startsWith(p) && bare.length > p.length) ?? '';
	// Walk the original word, skipping tashkeel, until `prefix.length` letters have passed.
	let letters = 0;
	let i = 0;
	while (i < word.length && letters < prefix.length) {
		if (!HARAKA.test(word[i])) letters++;
		i++;
	}
	while (i < word.length && HARAKA.test(word[i])) i++;
	return i;
}

function darijaWord(word: string): string {
	return word.replace(/ث/g, 'ت').replace(/ذ/g, 'د').replace(/ظ/g, 'ض');
}

/** Whether the word, or what follows its prefix, starts like one of these. */
function startsLike(word: string, stems: string[]): boolean {
	const bare = word.replace(HARAKAT, '');
	return ['', ...PREFIXES].some((p) => bare.startsWith(p) && stems.some((s) => bare.startsWith(s, p.length)));
}

function spokenWord(word: string, hardG: boolean): string {
	const sAndZ = startsLike(word, hardG ? EGYPTIAN_S_AND_Z : LEVANTINE_S_AND_Z);
	const keepsQ = hardG && startsLike(word, EGYPTIAN_KEEPS_Q);
	const known = sAndZ || keepsQ ? undefined : lookup(word);
	if (known) return known.entry === null ? word : known.prefix + known.entry;

	const start = stemStart(word);
	let out = '';
	for (let i = 0; i < word.length; i++) {
		const ch = word[i];
		if (ch === 'ج' && hardG) out += 'گ';
		else if (ch === 'ث') out += sAndZ ? 'س' : 'ت';
		else if (ch === 'ذ') out += sAndZ ? 'ز' : 'د';
		else if (ch === 'ق' && !keepsQ) out += i === start || i === 0 ? 'أ' : 'ء';
		else out += ch;
	}
	return out;
}

/** These start with ال but don't belong to the word before: "ten in the morning", not "the morning's ten". */
const NOT_LINKED = new Set(['الحمد', 'الصبح', 'النهارده', 'النهاردة', 'الليلة', 'الساعة']);

/** Ends each word the way it's spoken. `text` is a whole line: ة depends on the next word. */
function dropCaseEndings(text: string): string {
	return text.replace(/[ء-ْٰگ]+/g, (word, offset: number) => {
		const bare = word.replace(HARAKAT, '');
		if (bare.endsWith('لله')) return word;
		if (bare.endsWith('ة')) {
			// "The X of the Y" is where the t is said: odit in-nom, the bedroom.
			const next = text.slice(offset + word.length).match(/^\s+(ال[ء-ْٰگ]+)/)?.[1].replace(HARAKAT, '');
			// A kasra before the ة marks it too, whatever comes next: sawrit yulyu, the July Revolution.
			const marked = /ِة$/.test(word) && /^\s+[ء-ي]/.test(text.slice(offset + word.length));
			const linked = marked || (next && !NOT_LINKED.has(next) && !/^([وفبك]?ال|لل)/.test(bare));
			// After a long a there is no vowel to add: hayaat, and hayaa on its own.
			if (bare.endsWith('اة')) return word.replace(/ة[ً-ْٰ]*$/, linked ? 'تْ' : '');
			return linked ? word.replace(/[ً-ْٰ]*ة[ً-ْٰ]*$/, 'ِتْ') : word.replace(/ة[ً-ْٰ]*$/, 'ا');
		}
		if (/َّ?ه$/.test(word)) return word.replace(/ه$/, 'ا');
		// Without tashkeel there is no telling how the writer meant it to end.
		return bare.length > 1 && bare !== word && /[بتثجحخدذرزسشصضطظعغفقكلمنهگء]$/.test(word) ? `${word}ْ` : word;
	});
}

const NOT_LINKED_LEVANTINE = new Set([...NOT_LINKED, 'المسا', 'الظهر', 'اليوم', 'الماضي', 'الجاي']);

/** The Levantine endings: talbe, sayyara, ghurfit in-nom. */
function levantineEndings(text: string): string {
	return text.replace(/[ء-ْٰ]+/g, (word, offset: number) => {
		const bare = word.replace(HARAKAT, '');
		// Closed with a sukun, baddak (you want, to a man) comes out "baddik".
		if (bare.endsWith('لله') || word.endsWith('بَدَّك')) return word;
		if (bare.endsWith('ة')) {
			const next = text.slice(offset + word.length).match(/^\s+(ال[ء-ْٰ]+)/)?.[1].replace(HARAKAT, '');
			if (next && !NOT_LINKED_LEVANTINE.has(next) && !/^([وفبك]?ال|لل|عال)/.test(bare)) return word.replace(/[ً-ْٰ]*ة[ً-ْٰ]*$/, 'ِتْ');
			return /ِّ?ة$/.test(word) ? word.replace(/ة$/, 'ه') : word.replace(/ة[ً-ْٰ]*$/, 'ا');
		}
		// ـَه and ـِه (دِئيئَه، أُسْتازِه) are already how they should be read.
		return bare.length > 1 && bare !== word && !/[َِ]ه$/.test(word) && /[بتثجحخدذرزسشصضطظعغفقكلمنهء]$/.test(word) ? `${word}ْ` : word;
	});
}

/** Darija words the voice only gets right in another spelling: it adds an "n" to hamra, and says "al-yawm". */
const DARIJA_WORDS: Record<string, string> = {
	'حَمْرا': 'حَمْرَا',
	'مَرْحْبا': 'مَرْحْبَا',
	'جيت': 'جِيتْ',
	'الْيوم': 'لْيومْ',
	'عَمّْري': 'عَمْري'
};

/** Whole Darija lines where the voice adds a syllable after "and", spelled out. */
const DARIJA_LINES: Record<string, string> = {
	'كَنْشْرَب قَهْوَة وْ مَن بَعْد كَنْمْشي لْ الْخَدْمَة': 'كَنْشْرَبْ قَهْوَا وُمَنْ بَعْدْ كَنْمْشي لْ الْخَدْمَا',
	'هادي مْراتو قْصيرَة وْ شْعَرْها حْمَر': 'هادي مْراتو قْصيرَا وُشْعَرْها حْمَرْ'
};

/**
 * The Darija endings: qehwa, shrikt n-nas. In a line written with tashkeel, a word with
 * none (هاد, واش) is closed too, or it comes out "haada".
 */
function darijaEndings(text: string): string {
	if (!HARAKA.test(text)) return DARIJA_WORDS[text] ?? text;
	return text.replace(/[ء-ْٰڤگپ]+/g, (word, offset: number) => {
		if (word in DARIJA_WORDS) return DARIJA_WORDS[word];
		const bare = word.replace(HARAKAT, '');
		if (/(لله|الله|شاء)$/.test(bare)) return word;
		// Only a kasra marks "the X of the Y", where the t is said.
		if (/ِة$/.test(word) && /^\s+[ء-ي]/.test(text.slice(offset + word.length))) return word.replace(/ِة$/, 'َتْ');
		if (bare.endsWith('ة')) return word.replace(/ة[ً-ْٰ]*$/, bare.endsWith('اة') ? '' : 'ا');
		return bare.length > 1 && /[بتثجحخدذرزسشصضطظعغفقكلمنهءڤگپ]$/.test(word) ? `${word}ْ` : word;
	});
}

/** Iraqi words the voice only gets right in another spelling: "hamran", "baby" for bibi, "a'yun". */
const IRAQI_WORDS: Record<string, string> = {
	'حَمْرا': 'حَمْرَا',
	'بيبي': 'بِيبِي',
	'عْيون': 'عُيون',
	'عْيونْها': 'عُيونْها',
	'جيت': 'جِيت',
	'الْموضَة': 'الْمودَة',
	'سيدا': 'سِيدَا',
	'دَوا': 'دَوَا',
	'سَوا': 'سَوَا',
	'وَرا': 'وَرَا',
	'عَالْهَوا': 'عَالْهَوَا',
	'عادَةً': 'عادَتَنْ',
	'خَروف': 'خَرُوف',
	'تَطْبيق': 'تَطْبِيق',
	'تِقْلَق': 'تِقْلَقْ',
	'شْصار': 'شِصار',
	'ثْلاثَة': 'ثْلاثَه',
	'وْثْلاثَة': 'وْثْلاثَه'
};

/** Iraqi words the voice drops or garbles when they are the whole line: an opening consonant with no vowel, or an unlinked ة. */
const IRAQI_LINES: Record<string, string> = {
	'نْسَوّي': 'نِسَوّي',
	'نْكون': 'نِكونْ',
	'نْزور': 'نِزورْ',
	'نْشوف': 'نِشوفْ',
	'نْناقِش': 'نِناقِشْ',
	'غُرْفِة': 'غُرْفَتْ',
	'كُرِة': 'كُرَتْ',
	'طيبَة': 'طِيبَتْ',
	'أُخُت': 'أُخُتْ، أُخُتْ',
	'هْناك': 'هِناكْ',
	'يْعافيك': 'يِعافِيكْ',
	'الله يْعافيك': 'أَلّا يِعافِيكْ',
	'شْتْريد تْصير لَمَّن تِكْبَر؟': 'شِتْريدْ تْصيرْ لَمَّنْ تِكْبَرْ؟',
	'خَمِس سْنين': 'خَمِسْ سِنينْ',
	'الشَّطّ': 'إِشْ شَطْ',
	'الْخَميس زين؟': 'إِلْخَميسْ، زينْ؟'
};

/** "The" as Iraqis say it, or the voice reads it the Fusha way, "al": il-beet, ish-shatt, ij-jaww, wil-walad. Khaleeji keeps the l before j: il-jaam3a. */
const iraqiArticle = (word: string, joinsJ = false) =>
	(joinsJ ? word.replace(/^((?:وْ|عَ|هَ)?)الْج/, '$1الجّ') : word)
		.replace(/^الل(?=[^ّ])/, 'اللّ')
		.replace(/^(وْ|عَ|هَ|)ال(?=[ء-يچ][َُِ]?ّ)/, (_, p) => ({ 'وْ': 'وِ' })[p as string] ?? (p || 'إِ'))
		.replace(/^(وْ|)ال(?=ْ|[أإآ])/, (_, p) => (p ? 'وِل' : 'إِل'));

/** The Iraqi sounds and endings: agdar, chaay, gahwa, kurat salla. Text without tashkeel is left as it is. */
function iraqiSpelling(text: string, words = IRAQI_WORDS, spoken = IRAQI_SPOKEN_WORDS): string {
	if (!HARAKA.test(text)) return spoken[text] ?? text;
	return text.replace(/[ء-ْٰ]+/g, (written, offset: number) => {
		if (/(لله|الله|شاء)$/.test(written.replace(HARAKAT, ''))) return written;
		if (written in words && /ه$/.test(words[written])) return words[written];
		const word = iraqiArticle((words[written] ?? spoken[written] ?? written).replace(/ض/g, 'ظ'), words === IRAQI_WORDS);
		const bare = word.replace(HARAKAT, '');
		// Only a kasra marks "the X of the Y", where the t is said.
		if (/ِّ?ة$/.test(word) && /^\s+[ء-ي]/.test(text.slice(offset + written.length))) return word.replace(/ِ(ّ?)ة$/, 'َ$1تْ');
		if (bare.endsWith('ة')) return word.replace(/ة[ً-ْٰ]*$/, bare.endsWith('اة') ? '' : 'ا');
		// hassa, nafsa: the ه is only spelling, except in akrah (I hate).
		if (/َّ?ه$/.test(word) && !bare.endsWith('أكره')) return word.replace(/ه$/, 'ا');
		// A doubled last letter gets a vowel after it ("kulla yom"), so it's written once.
		return bare.length > 1 && /[بتثجحخدذرزسشصضطظعغفقكلمنهءگچ]ّ?$/.test(word) ? `${word.replace(/ّ$/, '')}ْ` : word;
	});
}

/** Gulf words the voice only gets right in another spelling: "hamran". */
const KHALEEJI_WORDS: Record<string, string> = {
	'حَمْرا': 'حَمْرَا',
	'سَوا': 'سَوَا',
	'وَرا': 'وَرَا',
	'دَوا': 'دُوَا',
	'عَالْهَوا': 'عَالْهَوَا',
	'عادَةً': 'عادَتَنْ',
	'ضَوّ': 'ضَوْ',
	'سَبْع': 'سَبِع',
	'رَكْض': 'رَكِض',
	'عْيال': 'عِيال',
	'ذوق': 'ذُوگ',
	'جَدّوه': 'يَدُّو',
	'قَطْو': 'گَطُو',
	'الْقَطْو': 'الْگَطُو',
	'الْجْديد': 'الْيِديد',
	'وَجْه': 'وَيِه',
	'أَلْف': 'أَلِف'
};

/** Gulf lines with a word that is spelled the same to a man and to a woman (these are to a woman), or that the voice says badly on its own. */
const KHALEEJI_LINES: Record<string, string> = {
	'ما أَبي كيس مَشْكور': 'ما أَبي كيسْ، مَشْكورْ',
	'زين': 'زينْ، زينْ',
	'حَيّاك': 'حَيّاچْ',
	'وِيّاك': 'وِيّاچْ',
	'عَليك': 'عَليچْ',
	'تْفَضَّلي حَيّاك': 'تْفَظَّلي حَيّاچْ',
	'أَنا وِيّاك': 'أَنا وِيّاچْ',
	'لايِق عَليك وايِد': 'لايِگْ عَليچْ وايِدْ',
	'هَالْفُسْتان لايِق عَليك وايِد': 'هَالْفُسْتانْ لايِگْ عَليچْ وايِدْ'
};

/**
 * Spoken Fusha: a silent ة (written with a sukun) was often read "-at", a final
 * "-ki" (haluki, to a woman) lost its vowel, and so did hadhihi and ha'ula'i.
 */
const fushaEndings = (text: string) =>
	text
		.replace(/ةْ|ة[\u064c-\u0650](?=[؟?!.،\s]*$)/g, 'هْ')
		// "ila l-" and "ala l-": written with their ى, the voice stumbles or adds syllables.
		.replace(/(إِلَ|عَلَ)ى(?= ا)/g, '$1')
		.replace(/جِدًّا/g, 'جِدَّنْ')
		// Ending in a sukun, this one word trails off into noise.
		.replace(/يَسَارْ(?=[؟?!.،\s]*$)/, 'يَسَارِ')
		.replace(/هَذِهِ/g, 'هَاذِهِي')
		.replace(/هَؤُلَاءِ/g, 'هَؤُلَائِي')
		.replace(/كِ(?=[؟?!.،\s]*$)/, 'كِي');

/** Saudi (Hijazi): ق is a hard g, "the" is il-, and there are no formal endings. Text without tashkeel is left as it is. */
function saudiSpelling(text: string): string {
	if (!HARAKA.test(text)) return text;
	return text.replace(/[ء-ْٰ]+/g, (written) => {
		const bare = written.replace(HARAKAT, '');
		if (/(لله|الله|شاء)$/.test(bare)) return written;
		const word = iraqiArticle(written).replace(/ق/g, 'گ');
		if (bare.endsWith('ة')) return word.replace(/ة[ً-ْٰ]*$/, bare.endsWith('اة') ? '' : 'ا');
		return bare.length > 1 && /[بتثجحخدذرزسشصضطظعغفكلمنهءگ]ّ?$/.test(word) ? `${word.replace(/ّ$/, '')}ْ` : word;
	});
}

/** The text as the voice should read it, for this dialect. */
export function spellForSpeech(text: string, dialect: string): string {
	if (dialect === 'darija') return DARIJA_LINES[text] ?? darijaEndings(text.replace(ARABIC_WORD, darijaWord));
	if (dialect === 'iraqi') return IRAQI_LINES[text] ?? iraqiSpelling(text);
	if (dialect === 'khaleeji') {
		// "The X of the Y" taught on its own keeps its t: ghurfat.
		const spelled = KHALEEJI_LINES[text] ?? iraqiSpelling(/^\S+ِّ?ة$/.test(text) ? `${text} ب` : text, KHALEEJI_WORDS, KHALEEJI_SPOKEN_WORDS);
		return spelled.replace(/تْ ب$/, 'تْ');
	}
	if (dialect === 'saudi') return saudiSpelling(text);
	if (dialect === 'fusha') return fushaEndings(text);
	if (dialect !== 'egyptian-arabic' && dialect !== 'levantine') return text;
	if (dialect === 'levantine' && text in LEVANTINE_LINES) return LEVANTINE_LINES[text];
	const hardG = dialect === 'egyptian-arabic';
	const known = hardG ? text : text.replace(/[ء-ْٰ]+/g, (word) => {
		const bare = word.replace(HARAKAT, '');
		if (bare in LEVANTINE_WORDS) return LEVANTINE_WORDS[bare];
		return bare[0] === 'و' && bare.slice(1) in LEVANTINE_WORDS ? `وْ${LEVANTINE_WORDS[bare.slice(1)]}` : word;
	});
	const spelled = known.replace(ARABIC_WORD, (word) => spokenWord(word, hardG));
	// "inshalla" is one word in speech.
	return hardG ? dropCaseEndings(spelled) : levantineEndings(spelled).replace(/إ[ِ]?ن[ْ]? شاء[َْ]? الله/g, 'إِنْشالله').replace(/^الله(?= )/, 'أَلّا');
}
