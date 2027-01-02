/**
 * The short listening demos on /speak-arabic-with-ai, /about and the signed-out
 * home page. They replay clips from the first guided lesson in each dialect, so
 * nothing extra is recorded; demos.test.ts fails if a lesson is re-recorded and
 * a clip here is left behind.
 */
export interface DemoPhrase {
	clip: string;
	arabic: string;
	transliteration: string;
	english: string;
}

export interface DemoLine {
	clip: string;
	text: string;
	/** Spoken after the line, in order. */
	phrases: DemoPhrase[];
	/** What follows: the "your turn" sound alone, or the sound and time to speak. */
	then?: 'chime' | 'turn';
	/** Asked from memory: the phrase plays after the learner's turn. */
	recall?: boolean;
}

export interface GuidedDemo {
	dialect: 'egyptian-arabic' | 'levantine' | 'fusha';
	label: string;
	/** The lesson the clips come from. */
	lesson: string;
	lines: DemoLine[];
}

const AHLAN: DemoPhrase = { clip: '5f31212e1566687d', arabic: 'أَهْلًا', transliteration: 'ahlan', english: 'hello' };
const IZZAYAK: DemoPhrase = { clip: 'b6c456735679491e', arabic: 'إِزَيَّك؟', transliteration: 'izzayak?', english: 'how are you? (to a man)' };
const IZZAYIK: DemoPhrase = { clip: '87b9931b6813e127', arabic: 'إِزَيِّك؟', transliteration: 'izzayik?', english: 'how are you? (to a woman)' };

const MARHABA = { arabic: 'مَرْحَبا', transliteration: 'marhaba', english: 'hello' };
const KIFAK: DemoPhrase = { clip: '00d1566aed3a97f9', arabic: 'كِيفَك؟', transliteration: 'kifak?', english: 'how are you? (to a man)' };
const KIFIK: DemoPhrase = { clip: '838ebe830e4f62a7', arabic: 'كِيفِك؟', transliteration: 'kifik?', english: 'how are you? (to a woman)' };

const MARHABAN = { arabic: 'مَرْحَبًا', transliteration: 'marḥaban', english: 'hello' };
const HALUKA: DemoPhrase = { clip: '85290b448d0ce45f', arabic: 'كَيْفَ حَالُكَ؟', transliteration: 'kayfa ḥāluka?', english: 'how are you? (to a man)' };
const HALUKI: DemoPhrase = { clip: 'b02c68902bc69792', arabic: 'كَيْفَ حَالُكِ؟', transliteration: 'kayfa ḥāluki?', english: 'how are you? (to a woman)' };

const YOUR_TURN: DemoLine = {
	clip: '3a59edefae0d39ce',
	text: "When you hear this sound, it's your turn to speak.",
	phrases: [],
	then: 'chime'
};

export const GUIDED_DEMOS: GuidedDemo[] = [
	{
		dialect: 'egyptian-arabic',
		label: 'Egyptian',
		lesson: 'eg-a1-u02',
		lines: [
			YOUR_TURN,
			{ clip: 'b517f1ac7116994c', text: 'The easiest way to say hello is', phrases: [AHLAN] },
			{ clip: '736060dfebff6f1e', text: 'Say it with me.', phrases: [AHLAN], then: 'turn' },
			{
				clip: 'f705f3cbc2e80f3b',
				text: "Next, how are you. If you're talking to a man, it's",
				phrases: [IZZAYAK],
				then: 'turn'
			},
			{
				clip: 'e4f227cb25fbb419',
				text: "Now listen for what changes when you're talking to a woman.",
				phrases: [IZZAYIK]
			},
			{
				clip: '43f2d8ece80ca5b7',
				text: "Only the ending changed. For a man it rhymes with back, and for a woman it rhymes with kick. You'll hear that pair all the time. Here they are together.",
				phrases: [IZZAYAK, IZZAYIK]
			},
			{
				clip: '3cfcaa43cf6006a0',
				text: 'And ask a woman how she is.',
				phrases: [IZZAYIK],
				then: 'turn',
				recall: true
			}
		]
	},
	{
		dialect: 'levantine',
		label: 'Levantine',
		lesson: 'base-a1-u02',
		lines: [
			YOUR_TURN,
			{ clip: '6dee6552cf046f98', text: "Here's how to say hello.", phrases: [{ clip: '569fc50e39fe2665', ...MARHABA }] },
			{
				clip: 'a8bd72dfd289e46f',
				text: "In the middle there's a sound English doesn't have. It's a strong, breathy H, like fogging up a mirror.",
				phrases: [{ clip: '81d8e2a10bd0be82', ...MARHABA }],
				then: 'turn'
			},
			{ clip: 'c4a94fa76723d96e', text: "Next, how are you. To a man, it's", phrases: [KIFAK], then: 'turn' },
			{
				clip: 'c5b781e5c58580ab',
				text: "Listen for what changes when you're talking to a woman.",
				phrases: [KIFIK]
			},
			{
				clip: '03d41769e6dfc74d',
				text: 'Only the ending. For a man it rhymes with back, and for a woman it rhymes with kick.',
				phrases: [KIFAK, KIFIK],
				then: 'turn'
			},
			{
				clip: '709235c598ced00f',
				text: "You're about to meet a man. Say hello, and ask how he is.",
				phrases: [
					{
						clip: '7731cee37707b2e0',
						arabic: 'مَرْحَبا كِيفَك؟',
						transliteration: 'marhaba, kifak?',
						english: 'hello, how are you? (to a man)'
					}
				],
				then: 'turn',
				recall: true
			}
		]
	},
	{
		dialect: 'fusha',
		label: 'Fusha (MSA)',
		lesson: 'base-a1-u02',
		lines: [
			YOUR_TURN,
			{
				clip: 'c04ba74c7cd3bc1a',
				text: "This is the Arabic of books, the news, and speeches. People use a dialect at home, but this is the one that every Arab country shares. Here's hello.",
				phrases: [{ clip: '74d21b30ca4d5795', ...MARHABAN }]
			},
			{
				clip: '8c4401558fc0a79a',
				text: "In the middle there's a strong, breathy H, like fogging up a mirror. Listen to the end, too. There's an N sound.",
				phrases: [{ clip: '25eb2e4d691223d1', ...MARHABAN }],
				then: 'turn'
			},
			{ clip: '9bd31e35a2d79e25', text: "Now, how are you. To a man, it's", phrases: [HALUKA], then: 'turn' },
			{
				clip: 'c5b781e5c58580ab',
				text: "Listen for what changes when you're talking to a woman.",
				phrases: [HALUKI]
			},
			{
				clip: '1863a7037d1dba7e',
				text: 'Only the very last vowel. For a woman, it ends like the English word key.',
				phrases: [HALUKA, HALUKI],
				then: 'turn'
			}
		]
	}
];

/** Dialects whose speaking lessons aren't voice-led yet; each links to its page. */
export const COMING_SOON = [
	{ label: 'Moroccan Darija', href: '/darija' },
	{ label: 'Iraqi', href: '/iraqi' },
	{ label: 'Gulf', href: '/khaleeji' },
	{ label: 'Saudi', href: '/saudi' }
] as const;
