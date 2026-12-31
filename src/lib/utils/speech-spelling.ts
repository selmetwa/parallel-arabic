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
 * (tlata, dheb, ḍher), whether the word is a learned one or not.
 *
 * A few words don't follow the rules: learned words where ث and ذ become s and
 * z, and words that keep the formal q. Those are in SPOKEN_WORDS and, for
 * Egyptian only, EGYPTIAN_S_AND_Z and EGYPTIAN_KEEPS_Q.
 */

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

/** The text as the voice should read it, for this dialect. Fusha is unchanged. */
export function spellForSpeech(text: string, dialect: string): string {
	if (dialect === 'darija') return text.replace(ARABIC_WORD, darijaWord);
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
