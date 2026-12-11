/**
 * The 28 letters as the alphabet lessons teach them: a sound, a short note, and
 * per dialect how that dialect says the letter (only where it differs) and a word
 * with it. Keys match src/lib/constants/alphabet.ts (glyphs and positional forms)
 * and /letters/audios/{key}.mp3.
 *
 * Words are "tashkeel | transliteration | english"; the clean spelling is the
 * tashkeel with its marks stripped. Transliteration is chat style (3 = ع, 7 = ح,
 * 2 = ء, doubled long vowels), standard letters only (no چ/گ).
 */
import type { Dialect } from '$lib/types/index';

export const LETTER_KEYS = [
	'alif', 'ba', 'ta', 'tha', 'jeem', 'haa', 'khaa', 'dal', 'dhal', 'ra', 'zay', 'seen', 'sheen', 'saad',
	'dhaad', 'taa', 'dhaa', 'ayn', 'ghayn', 'fa', 'qaf', 'kaf', 'lam', 'meem', 'noon', 'ha', 'waw', 'yaa'
] as const;
export type LetterKey = (typeof LETTER_KEYS)[number];

/** The sound in Modern Standard Arabic, and a note on the letter's shape or sound. */
export const LETTER_INFO: Record<LetterKey, { sound: string; note: string }> = {
	alif: { sound: 'a / long aa', note: 'Carries a vowel or stretches one into "aa". Never joins the letter after it.' },
	ba: { sound: 'B', note: 'One dot below.' },
	ta: { sound: 'T', note: 'Two dots above.' },
	tha: { sound: 'th, as in "think"', note: 'Three dots above.' },
	jeem: { sound: 'J', note: 'One dot inside the bowl.' },
	haa: { sound: 'a strong, breathy H', note: 'Made deep in the throat, like breathing on glasses. No English match.' },
	khaa: { sound: 'kh, as in Scottish "loch"', note: 'The same shape as ح, with a dot above.' },
	dal: { sound: 'D', note: 'Never joins the letter after it.' },
	dhal: { sound: 'th, as in "this"', note: 'The same shape as د, with a dot. Never joins the letter after it.' },
	ra: { sound: 'a tapped R', note: 'Never joins the letter after it.' },
	zay: { sound: 'Z', note: 'The same shape as ر, with a dot. Never joins the letter after it.' },
	seen: { sound: 'S', note: 'Three small teeth.' },
	sheen: { sound: 'SH', note: 'The same shape as س, with three dots.' },
	saad: { sound: 'a heavy S', note: 'Said with the tongue low and the mouth full, which darkens the vowels around it.' },
	dhaad: { sound: 'a heavy D', note: 'The same shape as ص, with a dot.' },
	taa: { sound: 'a heavy T', note: 'The heavy partner of ت.' },
	dhaa: { sound: 'a heavy "th" as in "this"', note: 'The same shape as ط, with a dot.' },
	ayn: { sound: '3, a squeeze in the throat', note: 'No English match: tighten the throat as you say "a". Written 3 in transliteration.' },
	ghayn: { sound: 'gh, like a French R', note: 'The same shape as ع, with a dot.' },
	fa: { sound: 'F', note: 'One dot above.' },
	qaf: { sound: 'Q, a K from far back in the throat', note: 'Two dots above, and a deeper bowl than ف.' },
	kaf: { sound: 'K', note: 'Has a small mark inside it.' },
	lam: { sound: 'L', note: 'Tall, with a hook.' },
	meem: { sound: 'M', note: 'A small round loop.' },
	noon: { sound: 'N', note: 'One dot above a bowl.' },
	ha: { sound: 'a soft H', note: 'Changes shape a lot as it joins.' },
	waw: { sound: 'W / long oo', note: 'A consonant or a long vowel. Never joins the letter after it.' },
	yaa: { sound: 'Y / long ee', note: 'A consonant or a long vowel. Two dots below.' }
};

/** How a dialect says a letter, where it differs from Modern Standard Arabic. */
export const DIALECT_SOUNDS: Partial<Record<Dialect, Partial<Record<LetterKey, string>>>> = {
	'egyptian-arabic': {
		tha: 'T or S',
		jeem: 'G, as in "go"',
		dhal: 'Z or D',
		dhaa: 'a heavy Z',
		qaf: 'a catch in the throat, written 2'
	},
	levantine: {
		tha: 'T or S',
		jeem: 'zh, as in "measure"',
		dhal: 'Z or D',
		dhaa: 'a heavy Z',
		qaf: 'a catch in the throat, written 2'
	},
	darija: {
		tha: 'T',
		jeem: 'zh, as in "measure"',
		dhal: 'D',
		dhaa: 'a heavy D'
	},
	iraqi: {
		dhaad: 'a heavy "th", like ظ',
		qaf: 'G, as in "go"',
		kaf: 'K, and CH in some words'
	},
	khaleeji: {
		dhaad: 'a heavy "th", like ظ',
		qaf: 'G, as in "go"',
		kaf: 'K, and CH in some words'
	},
	saudi: {
		tha: 'T or S',
		dhal: 'Z or D',
		dhaa: 'a heavy Z',
		qaf: 'G, as in "go"'
	}
};

/** A word with each letter, as each dialect says it. */
export const LETTER_WORDS: Record<LetterKey, Record<Dialect, string>> = {
	alif: {
		fusha: 'أَنا | ana | I',
		'egyptian-arabic': 'أَنا | ana | I',
		levantine: 'أَنا | ana | I',
		darija: 'أَنا | ana | I',
		iraqi: 'آني | aani | I',
		khaleeji: 'أَنا | ana | I',
		saudi: 'أَنا | ana | I'
	},
	ba: {
		fusha: 'باب | baab | door',
		'egyptian-arabic': 'باب | baab | door',
		levantine: 'باب | baab | door',
		darija: 'باب | baab | door',
		iraqi: 'باب | baab | door',
		khaleeji: 'باب | baab | door',
		saudi: 'باب | baab | door'
	},
	ta: {
		fusha: 'تُفّاح | tuffaa7 | apples',
		'egyptian-arabic': 'تُفّاح | toffaa7 | apples',
		levantine: 'تِفّاح | tiffaa7 | apples',
		darija: 'تُفّاح | teffaa7 | apples',
		iraqi: 'تُفّاح | tiffaa7 | apples',
		khaleeji: 'تُفّاح | tiffaa7 | apples',
		saudi: 'تُفّاح | tuffaa7 | apples'
	},
	tha: {
		fusha: 'ثوم | thoom | garlic',
		'egyptian-arabic': 'ثوم | toom | garlic',
		levantine: 'ثوم | toom | garlic',
		darija: 'ثوم | toom | garlic',
		iraqi: 'ثوم | thoom | garlic',
		khaleeji: 'ثوم | thoom | garlic',
		saudi: 'ثوم | toom | garlic'
	},
	jeem: {
		fusha: 'جَمَل | jamal | camel',
		'egyptian-arabic': 'جَمَل | gamal | camel',
		levantine: 'جَمَل | jamal | camel',
		darija: 'جْمَل | jmel | camel',
		iraqi: 'جَمَل | jamal | camel',
		khaleeji: 'جَمَل | jamal | camel',
		saudi: 'جَمَل | jamal | camel'
	},
	haa: {
		fusha: 'حَليب | 7aleeb | milk',
		'egyptian-arabic': 'حَبيبي | 7abeebi | my dear',
		levantine: 'حَليب | 7aleeb | milk',
		darija: 'حْليب | 7leeb | milk',
		iraqi: 'حَليب | 7aleeb | milk',
		khaleeji: 'حَليب | 7aleeb | milk',
		saudi: 'حَليب | 7aleeb | milk'
	},
	khaa: {
		fusha: 'خُبْز | khubz | bread',
		'egyptian-arabic': 'خِيار | khiyaar | cucumber',
		levantine: 'خُبْز | khubz | bread',
		darija: 'خُبْز | khobz | bread',
		iraqi: 'خُبُز | khubuz | bread',
		khaleeji: 'خُبْز | khubz | bread',
		saudi: 'خُبْز | khubz | bread'
	},
	dal: {
		fusha: 'دَرْس | dars | lesson',
		'egyptian-arabic': 'دَرْس | dars | lesson',
		levantine: 'دَرْس | dars | lesson',
		darija: 'دار | daar | house',
		iraqi: 'دَرِس | daris | lesson',
		khaleeji: 'دَرْس | dars | lesson',
		saudi: 'دَرْس | dars | lesson'
	},
	dhal: {
		fusha: 'ذَهَب | dhahab | gold',
		'egyptian-arabic': 'ذُرة | dora | corn',
		levantine: 'ذَهَب | dahab | gold',
		darija: 'ذْهَب | deheb | gold',
		iraqi: 'ذَهَب | dhahab | gold',
		khaleeji: 'ذَهَب | dhahab | gold',
		saudi: 'ذَهَب | dahab | gold'
	},
	ra: {
		fusha: 'رَأْس | ra2s | head',
		'egyptian-arabic': 'راس | raas | head',
		levantine: 'راس | raas | head',
		darija: 'راس | raas | head',
		iraqi: 'راس | raas | head',
		khaleeji: 'راس | raas | head',
		saudi: 'راس | raas | head'
	},
	zay: {
		fusha: 'زَيْت | zayt | oil',
		'egyptian-arabic': 'زيت | zeet | oil',
		levantine: 'زيت | zeet | oil',
		darija: 'زيت | zeet | oil',
		iraqi: 'زيت | zeet | oil',
		khaleeji: 'زيت | zeet | oil',
		saudi: 'زيت | zeet | oil'
	},
	seen: {
		fusha: 'سَمَك | samak | fish',
		'egyptian-arabic': 'سَمَك | samak | fish',
		levantine: 'سَمَك | samak | fish',
		darija: 'سُكّر | sokkar | sugar',
		iraqi: 'سِمَك | simach | fish',
		khaleeji: 'سِمَك | simach | fish',
		saudi: 'سَمَك | samak | fish'
	},
	sheen: {
		fusha: 'شَمْس | shams | sun',
		'egyptian-arabic': 'شاي | shaay | tea',
		levantine: 'شاي | shaay | tea',
		darija: 'شَمْس | shems | sun',
		iraqi: 'شَمِس | shamis | sun',
		khaleeji: 'شَمْس | shams | sun',
		saudi: 'شاهي | shaahi | tea'
	},
	saad: {
		fusha: 'صَديق | sadeeq | friend',
		'egyptian-arabic': 'صاحِب | saa7ib | friend',
		levantine: 'صاحِب | saa7ib | friend',
		darija: 'صاحْب | saa7eb | friend',
		iraqi: 'صَديق | sadeeg | friend',
		khaleeji: 'صاحِب | saa7ib | friend',
		saudi: 'صاحِب | saa7ib | friend'
	},
	dhaad: {
		fusha: 'ضَيْف | dayf | guest',
		'egyptian-arabic': 'ضيف | deef | guest',
		levantine: 'ضَيْف | dayf | guest',
		darija: 'ضَيْف | dayf | guest',
		iraqi: 'ضيف | dheef | guest',
		khaleeji: 'ضيف | dheef | guest',
		saudi: 'ضيف | deef | guest'
	},
	taa: {
		fusha: 'طائِرة | taa2ira | airplane',
		'egyptian-arabic': 'طَيّارة | tayyaara | airplane',
		levantine: 'طَيّارة | tayyaara | airplane',
		darija: 'طَيّارة | tiyyaara | airplane',
		iraqi: 'طَيّارة | tayyaara | airplane',
		khaleeji: 'طَيّارة | tayyaara | airplane',
		saudi: 'طَيّارة | tayyaara | airplane'
	},
	dhaa: {
		fusha: 'ظَرْف | dharf | envelope',
		'egyptian-arabic': 'ظَرْف | zarf | envelope',
		levantine: 'ظَرْف | zarf | envelope',
		darija: 'ظَرْف | darf | envelope',
		iraqi: 'ظَرْف | dharf | envelope',
		khaleeji: 'ظَرْف | dharf | envelope',
		saudi: 'ظَرْف | zarf | envelope'
	},
	ayn: {
		fusha: 'عَيْن | 3ayn | eye',
		'egyptian-arabic': 'عين | 3een | eye',
		levantine: 'عَيْن | 3ayn | eye',
		darija: 'عَيْن | 3ayn | eye',
		iraqi: 'عين | 3een | eye',
		khaleeji: 'عَيْن | 3ayn | eye',
		saudi: 'عين | 3een | eye'
	},
	ghayn: {
		fusha: 'غُرْفة | ghurfa | room',
		'egyptian-arabic': 'غالي | ghaali | expensive',
		levantine: 'غُرْفة | ghurfe | room',
		darija: 'غالي | ghaali | expensive',
		iraqi: 'غُرْفة | ghurfa | room',
		khaleeji: 'غُرْفة | ghurfa | room',
		saudi: 'غُرْفة | ghurfa | room'
	},
	fa: {
		fusha: 'فيل | feel | elephant',
		'egyptian-arabic': 'فِلوس | filoos | money',
		levantine: 'فْطور | ftoor | breakfast',
		darija: 'فْلوس | floos | money',
		iraqi: 'فْلوس | floos | money',
		khaleeji: 'فْلوس | floos | money',
		saudi: 'فُلوس | fuloos | money'
	},
	qaf: {
		fusha: 'قَلْب | qalb | heart',
		'egyptian-arabic': 'قَلْب | 2alb | heart',
		levantine: 'قَلْب | 2alb | heart',
		darija: 'قَلْب | qelb | heart',
		iraqi: 'قَلُب | galub | heart',
		khaleeji: 'قَلْب | galb | heart',
		saudi: 'قَلْب | galb | heart'
	},
	kaf: {
		fusha: 'كِتاب | kitaab | book',
		'egyptian-arabic': 'كِتاب | kitaab | book',
		levantine: 'كْتاب | ktaab | book',
		darija: 'كْتاب | ktaab | book',
		iraqi: 'كِتاب | chitaab | book',
		khaleeji: 'كِتاب | kitaab | book',
		saudi: 'كِتاب | kitaab | book'
	},
	lam: {
		fusha: 'لَيْمون | laymoon | lemons',
		'egyptian-arabic': 'لَمون | lamoon | lemons',
		levantine: 'لَيْمون | laymoon | lemons',
		darija: 'ليمون | leemoon | lemons',
		iraqi: 'ليمون | leemoon | lemons',
		khaleeji: 'ليمون | leemoon | lemons',
		saudi: 'ليمون | leemoon | lemons'
	},
	meem: {
		fusha: 'ماء | maa2 | water',
		'egyptian-arabic': 'مَيّة | mayya | water',
		levantine: 'مَيّ | mayy | water',
		darija: 'ماكْلة | maakla | food',
		iraqi: 'مَيّ | mayy | water',
		khaleeji: 'ماي | maay | water',
		saudi: 'مُويَة | moya | water'
	},
	noon: {
		fusha: 'نَجْمة | najma | star',
		'egyptian-arabic': 'نِجْمة | negma | star',
		levantine: 'نِجْمة | nijme | star',
		darija: 'نَجْمة | nejma | star',
		iraqi: 'نَجْمة | najma | star',
		khaleeji: 'نِجْمة | nijma | star',
		saudi: 'نَجْمة | najma | star'
	},
	ha: {
		fusha: 'هُوَ | huwa | he',
		'egyptian-arabic': 'هُوَّ | howwa | he',
		levantine: 'هُوِّ | huwwe | he',
		darija: 'هُوَ | huwa | he',
		iraqi: 'هُوَّ | huwwa | he',
		khaleeji: 'هُوَ | huwa | he',
		saudi: 'هُوَّ | huwwa | he'
	},
	waw: {
		fusha: 'وَرْدة | warda | rose',
		'egyptian-arabic': 'وَرْدة | warda | rose',
		levantine: 'وَرْدة | warde | rose',
		darija: 'وَرْدة | warda | rose',
		iraqi: 'وَرْدة | warda | rose',
		khaleeji: 'وَرْدة | warda | rose',
		saudi: 'وَرْدة | warda | rose'
	},
	yaa: {
		fusha: 'يَوْم | yawm | day',
		'egyptian-arabic': 'يوم | yoom | day',
		levantine: 'يوم | yoom | day',
		darija: 'يَدّ | yedd | hand',
		iraqi: 'يوم | yoom | day',
		khaleeji: 'يوم | yoom | day',
		saudi: 'يوم | yoom | day'
	}
};
