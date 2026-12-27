import type { Dialect } from '$lib/types/index';

/**
 * Hand-written guides for the most-searched /how-to-say pages, shown under the
 * dialect cards. They answer what people search next: the warmer ways to say
 * it, saying it to a man or a woman, how to reply, and the common questions
 * ("is it shukran or sukran?"). Transliteration uses 3 for ع, 7 for ح, 2 for ء.
 */
export interface GuideExpression {
	arabic: string;
	transliteration: string;
	english: string;
	/** Where it's said, e.g. "Egypt, the Levant". */
	where: string;
	/** The voice its audio button uses: the first place in `where`, or Standard Arabic for "every dialect". */
	dialect: Dialect;
	note?: string;
}

export interface GuideSection {
	heading: string;
	body: string[];
	expressions?: GuideExpression[];
}

export interface HubGuide {
	sections: GuideSection[];
	faqs: { question: string; answer: string }[];
}

export const HUB_GUIDES: Record<string, HubGuide> = {
	'thank-you': {
		sections: [
			{
				heading: 'Thank you very much',
				body: [
					'To make shukran stronger, add a word after it, or swap in "a thousand thanks", which works in every dialect.'
				],
				expressions: [
					{ arabic: 'شكرا جزيلا', transliteration: 'shukran jazeelan', english: 'thank you very much', where: 'Standard Arabic, and polite speech everywhere', dialect: 'fusha' },
					{ arabic: 'ألف شكر', transliteration: 'alf shukr', english: 'a thousand thanks', where: 'Every dialect', dialect: 'fusha' },
					{ arabic: 'شكرا كتير', transliteration: 'shukran kteer', english: 'thanks a lot', where: 'The Levant', dialect: 'levantine' },
					{ arabic: 'ميرسي', transliteration: 'mersi', english: 'thanks (from French merci)', where: 'Lebanon, Morocco, and casually in Egypt', dialect: 'levantine' }
				]
			},
			{
				heading: 'What people say instead of shukran',
				body: [
					'Shukran is never wrong, but in everyday speech people usually thank each other with a small blessing. These are the ones you will hear most.'
				],
				expressions: [
					{ arabic: 'تسلم', transliteration: 'teslam', english: 'thanks (lit. "may you be safe")', where: 'Egypt, the Levant, the Gulf, Iraq', dialect: 'egyptian-arabic', note: 'Change the ending for who you thank: teslam to a man, teslami to a woman, teslamu to a group.' },
					{ arabic: 'تسلم إيدك', transliteration: 'teslam eedak', english: 'bless your hands', where: 'Egypt, the Levant', dialect: 'egyptian-arabic', note: 'For someone who cooked for you or made something with their hands.' },
					{ arabic: 'يعطيك العافية', transliteration: 'ya3teek el3afye', english: 'may God give you strength', where: 'The Levant, the Gulf', dialect: 'levantine', note: 'Said to someone who is working or has just done a job for you.' },
					{ arabic: 'ربنا يخليك', transliteration: 'rabbena ykhalleek', english: 'may God keep you', where: 'Egypt', dialect: 'egyptian-arabic' },
					{ arabic: 'ممنون', transliteration: 'mamnoon', english: 'grateful, obliged', where: 'The Levant, Iraq', dialect: 'levantine' },
					{ arabic: 'ما قصرت', transliteration: 'ma gassart', english: 'you did more than enough', where: 'Saudi Arabia, the Gulf', dialect: 'saudi', note: 'Literally "you didn\'t fall short". Very common after a favour.' },
					{ arabic: 'الله يبارك فيك', transliteration: 'llah ybarek fik', english: 'God bless you', where: 'Morocco', dialect: 'darija' }
				]
			},
			{
				heading: 'The religious way: jazak allahu khayran',
				body: [
					'جزاك الله خيرا (jazak allahu khayran), "may God reward you with good", is how many Muslims say thank you, Arab or not. It is the usual thanks in a mosque or for a kindness, and a polite reply is وإياك (wa iyyak), "and you too".',
					'Like teslam, it changes for who you are thanking: jazak to a man, jazaki to a woman, jazakum to a group.'
				]
			},
			{
				heading: 'How to reply to thank you',
				body: [
					'The replies above are the usual ones in each dialect. The ones that work almost everywhere are عفوا (3afwan) and العفو (el3afw), both "you\'re welcome". For something bigger, لا شكر على واجب (la shukr 3ala wajib), "no thanks needed for a duty", is polite in any country.'
				]
			}
		],
		faqs: [
			{
				question: 'Is it shukran or sukran?',
				answer: 'Shukran. It starts with ش, an "sh" sound. "Sukran" is a misspelling, and it is close to سكران (sakran), which means drunk, so the sh is worth getting right.'
			},
			{
				question: 'Can I say shukran in every Arab country?',
				answer: 'Yes. Shukran is understood and used everywhere, from Morocco to Iraq, in formal and casual speech. The local alternatives above just sound warmer.'
			},
			{
				question: 'Do Muslims say shukran?',
				answer: 'Yes, all the time. Many Muslims also say jazak allahu khayran, especially for a kindness or a favour, but shukran is just as normal and has no religious meaning.'
			},
			{
				question: 'How do you say thank you to a woman in Arabic?',
				answer: 'Shukran stays the same for everyone. The blessings change: teslami instead of teslam, ya3teeki el3afye instead of ya3teek, and jazaki allahu khayran instead of jazak.'
			},
			{
				question: 'How do you write thank you in Arabic?',
				answer: 'شكرا, or شُكْرًا with the vowel marks. In English letters it is written shukran or shokran.'
			}
		]
	},

	'i-love-you': {
		sections: [
			{
				heading: 'It depends on who you are saying it to',
				body: [
					'In Arabic, "I love you" changes with the person you are talking to, not with who is speaking. A man and a woman say the same words to the same person.'
				],
				expressions: [
					{ arabic: 'بحبك', transliteration: 'ba7ebbak / ba7ebbik', english: 'I love you (to a man / to a woman)', where: 'Egypt', dialect: 'egyptian-arabic' },
					{ arabic: 'بحبك', transliteration: 'b7ebbak / b7ebbik', english: 'I love you (to a man / to a woman)', where: 'The Levant', dialect: 'levantine' },
					{ arabic: 'أحبك', transliteration: 'a7ebbak / a7ebbich', english: 'I love you (to a man / to a woman)', where: 'Iraq, Kuwait and much of the Gulf', dialect: 'iraqi' },
					{ arabic: 'كنبغيك', transliteration: 'kanbghik', english: 'I love you (to anyone)', where: 'Morocco', dialect: 'darija' },
					{ arabic: 'أحبك', transliteration: 'u7ibbuka / u7ibbuki', english: 'I love you (to a man / to a woman)', where: 'Standard Arabic', dialect: 'fusha', note: 'Mostly heard in songs, poetry and writing. In conversation people use their dialect.' }
				]
			},
			{
				heading: 'Words of love people really use',
				body: [
					'Arabic speakers often say it with a term of endearment instead of, or as well as, "I love you".'
				],
				expressions: [
					{ arabic: 'حبيبي / حبيبتي', transliteration: '7abibi / 7abibti', english: 'my love, my darling', where: 'Every dialect', dialect: 'fusha', note: 'Habibi to a man, habibti to a woman. Also used warmly with friends and family.' },
					{ arabic: 'يا روحي', transliteration: 'ya roo7i', english: 'my soul', where: 'Every dialect', dialect: 'fusha' },
					{ arabic: 'يا قلبي', transliteration: 'ya 2albi', english: 'my heart', where: 'Egypt, the Levant', dialect: 'egyptian-arabic', note: 'Pronounced ya galbi in the Gulf and Iraq.' },
					{ arabic: 'حياتي', transliteration: '7ayati', english: 'my life', where: 'Every dialect', dialect: 'fusha' },
					{ arabic: 'بموت فيك', transliteration: 'bmoot feek', english: 'I\'m crazy about you (lit. "I die in you")', where: 'The Levant', dialect: 'levantine' }
				]
			},
			{
				heading: 'I love you too',
				body: [
					'The easy reply is "and me too": وأنا كمان (w ana kaman) in Egypt, وأنا كمان (w ana kamen) in the Levant, وأنا بعد (w ana ba3ad) in the Gulf, وأنا هم (w ana hamm) in Iraq, and وأنا أيضا (wa ana aydan) in Standard Arabic.'
				]
			}
		],
		faqs: [
			{
				question: 'How do you say I love you to a man vs. a woman in Arabic?',
				answer: 'The ending changes for the person you are talking to. In Egyptian it is ba7ebbak to a man and ba7ebbik to a woman. In Standard Arabic it is u7ibbuka and u7ibbuki.'
			},
			{
				question: 'Do Arabs really say uhibbuka?',
				answer: 'Rarely in conversation. U7ibbuka is the Standard Arabic form you see in writing and songs. Day to day, people say it in their dialect, like ba7ebbak in Egypt or b7ebbak in Lebanon.'
			},
			{
				question: 'What does habibi mean?',
				answer: 'My love, or my dear. It is used for a partner, but just as often for friends, children and family. Habibti is the form for a woman.'
			}
		]
	},

	goodbye: {
		sections: [
			{
				heading: 'The goodbye that works everywhere',
				body: [
					'مع السلامة (ma3a salama), "go with safety", is understood in every Arab country. The reply is الله يسلمك (allah ysallmak) to a man or الله يسلمك (allah ysallmik) to a woman: "may God keep you safe".'
				]
			},
			{
				heading: 'Casual and local goodbyes',
				body: ['Among friends, most people use something shorter.'],
				expressions: [
					{ arabic: 'يلا باي', transliteration: 'yalla bye', english: 'OK, bye', where: 'Egypt, the Levant, the Gulf', dialect: 'egyptian-arabic' },
					{ arabic: 'بشوفك', transliteration: 'bshoofak', english: 'see you', where: 'The Levant', dialect: 'levantine' },
					{ arabic: 'أشوفك بعدين', transliteration: 'ashoofak ba3dein', english: 'see you later', where: 'Egypt', dialect: 'egyptian-arabic' },
					{ arabic: 'في أمان الله', transliteration: 'fi aman allah', english: 'in God\'s safety', where: 'The Gulf, Iraq', dialect: 'khaleeji' },
					{ arabic: 'بسلامة', transliteration: 'bslama', english: 'bye', where: 'Morocco', dialect: 'darija' },
					{ arabic: 'تهلا', transliteration: 'thalla', english: 'take care', where: 'Morocco', dialect: 'darija' },
					{ arabic: 'إلى اللقاء', transliteration: 'ila al-liqa2', english: 'until we meet again', where: 'Standard Arabic', dialect: 'fusha' }
				]
			}
		],
		faqs: [
			{
				question: 'What is the difference between ma3a salama and wada3an?',
				answer: 'وداعا (wada3an) is a final farewell, the kind you say when you may never see someone again, so it sounds dramatic in daily life. Ma3a salama is the normal everyday goodbye.'
			},
			{
				question: 'How do you reply to ma3a salama?',
				answer: 'Allah ysallmak to a man, allah ysallmik to a woman: "may God keep you safe". Saying ma3a salama back is fine too.'
			}
		]
	},

	welcome: {
		sections: [
			{
				heading: 'Welcoming someone',
				body: [
					'أهلا وسهلا (ahlan wa sahlan) is the welcome everyone knows. Hosts often repeat it, and say a few of the phrases below as a guest arrives.'
				],
				expressions: [
					{ arabic: 'أهلا وسهلا', transliteration: 'ahlan wa sahlan', english: 'welcome', where: 'Every dialect', dialect: 'fusha' },
					{ arabic: 'تفضل', transliteration: 'tfaddal', english: 'come in, please (to a man)', where: 'Every dialect', dialect: 'fusha', note: 'tfaddali to a woman, tfaddalu to a group.' },
					{ arabic: 'نورتنا', transliteration: 'nawwartna', english: 'you\'ve lit up our home', where: 'Egypt, the Levant', dialect: 'egyptian-arabic' },
					{ arabic: 'هلا والله', transliteration: 'hala wallah', english: 'welcome, truly', where: 'The Gulf, Saudi Arabia, Iraq', dialect: 'khaleeji' },
					{ arabic: 'مرحبا بيك', transliteration: 'mer7ba bik', english: 'welcome', where: 'Morocco', dialect: 'darija' }
				]
			},
			{
				heading: 'How to reply when you are welcomed',
				body: [
					'Answer ahlan wa sahlan with أهلا بيك (ahlan beek) to a man or أهلا بيكي (ahlan beeki) to a woman, "welcome to you". When someone says nawwartna, the reply is ده نورك (da noorak) in Egypt or منوّر بأهله (mnawwar b-ahlo) in the Levant: "it\'s your light".'
				]
			},
			{
				heading: '"Welcome" is not "you\'re welcome"',
				body: [
					'Ahlan wa sahlan is for greeting a guest. To answer someone who thanks you, say عفوا (3afwan) or العفو (el3afw). The thank-you page has the reply in every dialect.'
				]
			}
		],
		faqs: [
			{
				question: 'How do you say "you\'re welcome" in Arabic?',
				answer: '3afwan or el3afw. Ahlan wa sahlan means "welcome" as a greeting, not as an answer to thank you.'
			},
			{
				question: 'How do you reply to ahlan wa sahlan?',
				answer: 'Ahlan beek to a man, ahlan beeki to a woman. In the Levant you also hear ahlan feek.'
			}
		]
	},

	hello: {
		sections: [
			{
				heading: 'Three ways to say hello',
				body: [
					'Most greetings in Arabic come down to three words, and all of them work in every country.'
				],
				expressions: [
					{ arabic: 'السلام عليكم', transliteration: 'as-salamu 3alaykum', english: 'peace be upon you', where: 'Every dialect', dialect: 'fusha', note: 'The reply is وعليكم السلام (wa 3alaykum as-salam), "and upon you peace".' },
					{ arabic: 'مرحبا', transliteration: 'mar7aba', english: 'hello', where: 'Every dialect, especially the Levant', dialect: 'fusha' },
					{ arabic: 'أهلا', transliteration: 'ahlan', english: 'hi', where: 'Every dialect', dialect: 'fusha' }
				]
			},
			{
				heading: 'Local greetings',
				body: ['After hello, people usually ask how you are straight away. These are the local versions.'],
				expressions: [
					{ arabic: 'إزيك', transliteration: 'ezzayak / ezzayik', english: 'how are you? (to a man / a woman)', where: 'Egypt', dialect: 'egyptian-arabic' },
					{ arabic: 'كيفك', transliteration: 'keefak / keefik', english: 'how are you? (to a man / a woman)', where: 'The Levant', dialect: 'levantine' },
					{ arabic: 'هلا', transliteration: 'hala', english: 'hi', where: 'The Gulf, Saudi Arabia, Iraq', dialect: 'khaleeji' },
					{ arabic: 'شلونك', transliteration: 'shlonak', english: 'how are you?', where: 'Iraq, Kuwait', dialect: 'iraqi' },
					{ arabic: 'لاباس', transliteration: 'labas', english: 'how are you? / I\'m fine', where: 'Morocco', dialect: 'darija' }
				]
			}
		],
		faqs: [
			{
				question: 'Can non-Muslims say as-salamu alaykum?',
				answer: 'Yes. It is the everyday greeting in much of the Arab world and people of every faith use it. Marhaba and ahlan are neutral alternatives.'
			},
			{
				question: 'How do you reply to marhaba?',
				answer: 'Marhaba back, or ahlan. In the Levant people also say مرحبتين (mar7abtein), "two hellos".'
			}
		]
	}
};
