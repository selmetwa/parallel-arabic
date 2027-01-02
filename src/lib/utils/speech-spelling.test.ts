import { describe, expect, it } from 'vitest';
import { spellForSpeech } from './speech-spelling';

const eg = (text: string) => spellForSpeech(text, 'egyptian-arabic');

describe('spellForSpeech, Egyptian', () => {
	it('says ج as a hard g', () => {
		expect(eg('جِنِيه')).toBe('گِنِيهْ');
		expect(eg('حَاجَة')).toBe('حَاگَا');
		expect(eg('الْجَوّ')).toBe('الْگَوّ');
	});

	it('says ق as a hamza: on an alif at the start of a word, bare inside it', () => {
		expect(eg('قَهْوَة')).toBe('أَهْوَا');
		expect(eg('الْقَطْر')).toBe('الْأَطْرْ');
		expect(eg('وْالْقَهْوَة')).toBe('وْالْأَهْوَا');
		expect(eg('الطَّرِيق')).toBe('الطَّرِيءْ');
		expect(eg('مَعْلَقَة')).toBe('مَعْلَءَا');
	});

	it('says ث as t and ذ as d', () => {
		expect(eg('ثَلَّاجَة')).toBe('تَلَّاگَا');
		expect(eg('ذَهَب')).toBe('دَهَبْ');
	});

	it('keeps whole lines intact around the changed letters', () => {
		expect(eg('الْمَحَطَّة؟ خَمْسِين جِنِيه.')).toBe('الْمَحَطَّا؟ خَمْسِينْ گِنِيهْ.');
		expect(eg('تِشْرَب حَاجَة سُخْنَة؟ قَهْوَة؟')).toBe('تِشْرَبْ حَاگَا سُخْنَا؟ أَهْوَا؟');
	});

	it('uses the exceptions for words that do not follow the rules', () => {
		expect(eg('ثقافة')).toBe('سقافا');
		expect(eg('الثقافة')).toBe('السقافا');
		expect(eg('ذَكِي')).toBe('زكي');
		expect(eg('القرآن')).toBe('القرآن');
	});

	it('says a final ة or ـَه as a plain "a", never "atan" or "ahu"', () => {
		expect(eg('سَاعَة')).toBe('سَاعَا');
		expect(eg('ساعة')).toBe('ساعا');
		expect(eg('السَّاعَة عَشَرَة الصُّبْح')).toBe('السَّاعَا عَشَرَا الصُّبْحْ');
		expect(eg('الشَّنْطَة الْكِبِيرَة')).toBe('الشَّنْطَا الْكِبِيرَا');
		expect(eg('بُكْرَه')).toBe('بُكْرَا');
		expect(eg('بَرَّه')).toBe('بَرَّا');
	});

	it('says the t of ة in "the X of the Y"', () => {
		expect(eg('أُوضَة النُّوم')).toBe('أُوضِتْ النُّومْ');
	});

	it('closes a final consonant, so no case vowel is added', () => {
		expect(eg('عَنْدِي أُخْت')).toBe('عَنْدِي أُخْتْ');
		expect(eg('عَنْدُه بِيت؟')).toBe('عَنْدُهْ بِيتْ؟');
		expect(eg('اخت')).toBe('اخت');
		expect(eg('الْحَمْدُ لِلَّه')).toBe('الْحَمْدُ لِلَّه');
	});

	it('leaves Latin text and numbers alone', () => {
		expect(eg('wifi 305')).toBe('wifi 305');
	});
});

describe('spellForSpeech, Levantine', () => {
	const lev = (text: string) => spellForSpeech(text, 'levantine');

	it('says ق as a hamza, ث as t and ذ as d', () => {
		expect(lev('قَدّيش')).toBe('أَدّيشْ');
		expect(lev('قَهْوِة')).toBe('أَهْوِه');
		expect(lev('الطَّرِيق')).toBe('الطَّرِيءْ');
		expect(lev('ثَلَاثَة')).toBe('تَلَاتَا');
	});

	it('keeps ج as "j"', () => {
		expect(lev('جاج')).toBe('جاج');
		expect(lev('الْمَحَطَّة؟ جِنِيه')).toBe('الْمَحَطَّا؟ جِنِيهْ');
	});

	it('says ة as "e" after a kasra and "a" otherwise', () => {
		expect(lev('طالْبِة')).toBe('طالْبِه');
		expect(lev('سَيّارَة')).toBe('سَيّارَا');
	});

	it('respells words the voice gets wrong', () => {
		expect(lev('هِيِّ أُسْتاذِة؟')).toBe('هِيِّ أُسْتازِه؟');
		expect(lev('دْقيقَة وِحْدِة')).toBe('دِئيئَه وِحْدِه');
		expect(lev('إِنْ شاءَ الله')).toBe('إِنْشالله');
		expect(lev('تْلاتِة وْنُصّ')).toBe('تْلاتِه وْنُصْ');
		expect(lev('شو بَدَّك؟')).toBe('شو بَدَّك؟');
		expect(lev('الله مَعَك')).toBe('أَلّا مَعَكْ');
		expect(lev('بَدّي دَوا')).toBe('بَدّي دَوَا');
		expect(lev('تَذْكَرَة')).toBe('تَزْكَرَا');
		expect(lev('التَّلَوُّث')).toBe('التَّلَوُّسْ');
		expect(lev('هَالْكِتاب إِذا')).toBe('هَالْكِتابْ إزا');
		expect(lev('بَسّ في حَلّ')).toBe('بَسْ في حَلْ');
		expect(lev('دَرَجِة سِياحِيِّة')).toBe('دَرَجِ سِياحِيِّه');
		expect(lev('سِتِّة')).toBe('سِتِّه');
	});

	it('keeps the t of "the X of the Y"', () => {
		expect(lev('غُرْفِة النّوم')).toBe('غُرْفِتْ النّومْ');
		expect(lev('خَمْسِة الْمَسا')).toBe('خَمْسِه الْمَسا');
		expect(lev('السَّنِة الْماضْيِة')).toBe('السَّنِه الْماضْيِه');
	});

	it('closes a final consonant', () => {
		expect(lev('كَم؟')).toBe('كَمْ؟');
		expect(lev('الْحَمْدِلله')).toBe('الْحَمْدِلله');
	});

	it('uses the same exceptions', () => {
		expect(lev('إذا')).toBe('إزا');
		expect(lev('القرآن')).toBe('القرآن');
	});
});

describe('spellForSpeech, learned words in Egyptian', () => {
	const eg = (text: string) => spellForSpeech(text, 'egyptian-arabic');

	it('says s and z, with or without a prefix', () => {
		expect(eg('تَذْكَرَة')).toBe('تَزْكَرَا');
		expect(eg('الْمُذِيع')).toBe('الْمُزِيعْ');
		expect(eg('كَان فِيه إِيه قَبْل الثَّوْرَة؟')).toBe('كَانْ فِيهْ إِيهْ أَبْلْ السَّوْرَا؟');
	});

	it('says sanya for a second of time', () => {
		expect(eg('بِالثَّانْيَة')).toBe('بِالسَّانْيَا');
		expect(eg('وِبِالثَّانْيَة')).toBe('وِبِالسَّانْيَا');
	});

	it('keeps the formal q', () => {
		expect(eg('الِاقْتِصَاد')).toBe('الِاقْتِصَادْ');
		expect(eg('أَعْتَقِد')).toBe('أَعْتَقِدْ');
	});

	it('leaves everyday words alone', () => {
		expect(eg('دَهَب ذَهَب')).toBe('دَهَبْ دَهَبْ');
		expect(eg('قَهْوَة')).toBe('أَهْوَا');
	});

	it('says the t between two words when the ة has a kasra', () => {
		expect(eg('ثَوْرِة يُولْيُو')).toBe('سَوْرِتْ يُولْيُو');
		expect(eg('ثَوْرَة كْبِيرَة')).toBe('سَوْرَا كْبِيرَا');
	});

	it('adds nothing after a long a', () => {
		expect(eg('قَنَاة')).toBe('قَنَا');
		expect(eg('حَيَاة الْقَاهِرَة')).toBe('حَيَاتْ الْقَاهِرَا');
	});
});

describe('spellForSpeech, Darija', () => {
	const ma = (text: string) => spellForSpeech(text, 'darija');

	it('has no "th" sounds: ث as t, ذ as d, ظ as ḍ', () => {
		expect(ma('ثْلَاثَة')).toBe('تْلَاتَا');
		expect(ma('ذْهَب')).toBe('دْهَبْ');
		expect(ma('ظْهَر')).toBe('ضْهَرْ');
	});

	it('keeps ق and ج', () => {
		expect(ma('قَهْوَة جْمَل')).toBe('قَهْوَا جْمَلْ');
	});

	it('says ة as "a", and as "t" only when a kasra links it to the next word', () => {
		expect(ma('الدَّرَجَة السِّياحِيَّة')).toBe('الدَّرَجَا السِّياحِيَّا');
		expect(ma('بْلاصِة النّاس')).toBe('بْلاصَتْ النّاسْ');
		expect(ma('الْحَياة في الدُّوّار')).toBe('الْحَيا في الدُّوّارْ');
	});

	it('respells the words the voice gets wrong', () => {
		expect(ma('قاميجَة حَمْرا')).toBe('قاميجَا حَمْرَا');
		expect(ma('شْنو نْديرو الْيوم؟')).toBe('شْنو نْديرو لْيومْ؟');
		expect(ma('جيت')).toBe('جِيتْ');
	});

	it('closes every word of a line that has tashkeel, and leaves plain text alone', () => {
		expect(ma('واش هاد الْبيت؟')).toBe('واشْ هادْ الْبيتْ؟');
		expect(ma('إِن شاء الله')).toBe('إِنْ شاء الله');
		expect(ma('واش هاد البيت')).toBe('واش هاد البيت');
	});
});

describe('spellForSpeech, Fusha', () => {
	it('leaves it as written', () => {
		expect(spellForSpeech('جِنِيه قَهْوَة ثَلَّاجَة ذَهَب', 'fusha')).toBe('جِنِيه قَهْوَة ثَلَّاجَة ذَهَب');
	});

	it('writes out the final vowel of "your" to a woman, and only there', () => {
		expect(spellForSpeech('كَيْفَ حَالُكِ؟', 'fusha')).toBe('كَيْفَ حَالُكِي؟');
		expect(spellForSpeech('كَيْفَ حَالُكَ؟', 'fusha')).toBe('كَيْفَ حَالُكَ؟');
		expect(spellForSpeech('هَلْ بَيْتُكِ كَبِيرْ؟', 'fusha')).toBe('هَلْ بَيْتُكِ كَبِيرْ؟');
	});

	it('keeps a silent ة silent, and the vowels of "this" and "these"', () => {
		expect(spellForSpeech('هَذِهِ سَيَّارَةْ', 'fusha')).toBe('هَاذِهِي سَيَّارَهْ');
		expect(spellForSpeech('خَمْسَةُ أَقْلَامْ', 'fusha')).toBe('خَمْسَةُ أَقْلَامْ');
		// The same word on its own, as it is when tapped.
		expect(spellForSpeech('خَمْسَةُ', 'fusha')).toBe('خَمْسَهْ');
		expect(spellForSpeech('مُبَاشَرَةً', 'fusha')).toBe('مُبَاشَرَةً');
		expect(spellForSpeech('هَؤُلَاءِ طُلَّابْ', 'fusha')).toBe('هَؤُلَائِي طُلَّابْ');
	});

	it('runs "to" and "on" into a following "the"', () => {
		expect(spellForSpeech('أَذْهَبُ إِلَى الْعَمَلْ', 'fusha')).toBe('أَذْهَبُ إِلَ الْعَمَلْ');
		expect(spellForSpeech('أَكْتُبُ إِلَى أُمِّي', 'fusha')).toBe('أَكْتُبُ إِلَى أُمِّي');
	});
});

describe('spellForSpeech: Iraqi', () => {
	const iq = (text: string) => spellForSpeech(text, 'iraqi');

	it('says g and ch in the words that have them, and q in the others', () => {
		expect(iq('ما أَقْدَر')).toBe('ما أَگْدَرْ');
		expect(iq('كان عِنْدي شاي')).toBe('چانْ عِنْدي چاي');
		expect(iq('شاي')).toBe('چاي');
		expect(iq('قِصَّة')).toBe('قِصَّا');
	});

	it('keeps "th", and says ض like ظ', () => {
		expect(iq('ثَلِج')).toBe('ثَلِجْ');
		expect(iq('ضِعِت')).toBe('ظِعِتْ');
	});

	it('says ة and a final ـَه as "a", and ة as "t" only when a kasra links it', () => {
		expect(iq('كُرِة سَلَّة')).toBe('كُرَتْ سَلَّا');
		expect(iq('هَسَّه الْحَياة')).toBe('هَسَّا إِلْحَيا');
		expect(iq('وْأَكْرَه')).toBe('وْأَكْرَهْ');
	});

	it('says "the" as il, joined to the letters it joins in speech', () => {
		expect(iq('وين الْبَنْك؟')).toBe('وينْ إِلْبَنْكْ؟');
		expect(iq('الشّاي وْالْماي')).toBe('إِچّاي وِلْماي');
		expect(iq('الْجُمْعَة').normalize()).toBe('إِجُّمْعَا'.normalize());
		expect(iq('وْالسَّبِت عَالشَّطّ')).toBe('وِسَّبِتْ عَشَّطْ');
		expect(iq('بِالْمَطْبَخ')).toBe('بِالْمَطْبَخْ');
		expect(iq('الْحَمْدُ لله')).toBe('إِلْحَمْدُ لله');
	});

	it('writes a doubled last letter once', () => {
		expect(iq('كُلّ يوم')).toBe('كُلْ يومْ');
	});

	it('leaves text without tashkeel alone', () => {
		expect(iq('اريد قهوة')).toBe('اريد قهوة');
	});
});

describe('spellForSpeech: Khaleeji', () => {
	const kh = (text: string) => spellForSpeech(text, 'khaleeji');

	it('says g, ch and y in the words that have them, and j in the others', () => {
		expect(kh('ما أَقْدَر')).toBe('ما أَگْدَرْ');
		expect(kh('بْكَم؟')).toBe('بْچَمْ؟');
		expect(kh('جيت')).toBe('ييت');
		expect(kh('الْجامْعَة')).toBe('إِلْجامْعَا');
	});

	it('keeps كان as "kaan", except where it means "would", written كانْ', () => {
		expect(kh('مِنو كان؟')).toBe('مِنو كانْ؟');
		expect(kh('كانْ رِحْت')).toBe('چانْ رِحْتْ');
	});

	it('leaves Iraqi as it was', () => {
		expect(spellForSpeech('كان عِنْدي', 'iraqi')).toBe('چانْ عِنْدي');
		expect(spellForSpeech('حَمْرا', 'iraqi')).toBe('حَمْرَا');
	});
});

describe('spellForSpeech: Saudi', () => {
	it('says ق as g, "the" as il-, and drops formal endings', () => {
		expect(spellForSpeech('أَبْغى قَهْوَة لَوْ سَمَحْت', 'saudi')).toBe('أَبْغى گَهْوَا لَوْ سَمَحْتْ');
		expect(spellForSpeech('فين الْمَتْحَف؟', 'saudi')).toBe('فينْ إِلْمَتْحَفْ؟');
	});
});
