/**
 * /compare. What we say about each app comes from its own site, checked
 * December 2026 (`source`). No prices: they change too often to keep right.
 * Recheck a source before editing its entry, and update COMPARE_UPDATED.
 */
export const COMPARE_UPDATED = 'December 2026';

export interface ComparedApp {
	id: string;
	name: string;
	/** Which Arabic it teaches. */
	arabic: string;
	/** How you learn with it, for the table. */
	method: string;
	/** Who it suits, for the table. */
	bestFor: string;
	/** One line under the head-to-head heading. */
	summary: string;
	pickThem: string;
	pickUs: string;
	/** Where the facts came from. Not shown on the page. */
	source: string;
}

export const OURS = {
	arabic: 'Egyptian, Levantine, Iraqi, Gulf, Saudi, Moroccan and Modern Standard',
	method: 'Lessons, stories and a tutor you talk to',
	bestFor: 'Learning to speak one dialect, from the first words up'
};

export const COMPARED_APPS: ComparedApp[] = [
	{
		id: 'duolingo',
		name: 'Duolingo',
		arabic: 'A less formal, spoken Modern Standard',
		method: 'Short exercises that work like a game',
		bestFor: 'Starting from zero and building a daily habit',
		summary: 'A daily game in Modern Standard, or a course in the dialect people speak at home.',
		pickThem:
			'You want to try Arabic for a few minutes a day before you commit to anything, or you’re already learning another language there and like the streak.',
		pickUs:
			'You want to talk to people in Cairo, Beirut or Riyadh. Duolingo says itself that Modern Standard isn’t what people grow up speaking. Here you pick the dialect first, and every lesson stays in it.',
		source: 'https://blog.duolingo.com/what-makes-arabic-hard-and-why-that-shouldnt-stop-you-from-learning-it/'
	},
	{
		id: 'pimsleur',
		name: 'Pimsleur',
		arabic: 'Egyptian, Eastern (Levantine) and Modern Standard, as separate courses',
		method: 'Half-hour audio lessons you answer out loud',
		bestFor: 'Learning in the car or on a walk',
		summary: 'Two ways to learn by speaking. The difference is what happens after you answer.',
		pickThem:
			'You want half an hour of audio with nothing to look at, and a method that has been around for decades. It’s very good at getting beginners to talk.',
		pickUs:
			'You want to go further in your dialect. Pimsleur’s Egyptian course is 30 lessons. Our Egyptian course runs from A1 to C2, and our voice-led lessons listen to your answer and repeat the phrase if they didn’t understand you. You also get reading, stories and review.',
		source: 'https://www.pimsleur.com/learn-arabic-egyptian'
	},
	{
		id: 'rosetta-stone',
		name: 'Rosetta Stone',
		arabic: 'Modern Standard',
		method: 'Matching pictures to words, without translation',
		bestFor: 'Working things out from pictures, with no English',
		summary: 'Pictures and Modern Standard, or explanations in English and a dialect.',
		pickThem:
			'You learn best without translation, and you want Modern Standard for reading, news or formal settings. Its speech tool also scores your pronunciation.',
		pickUs:
			'You’d like someone to tell you why a word changes, or how to make the sound in the back of your throat. Our lessons explain in plain English, and they teach a dialect.',
		source: 'https://www.rosettastone.com/learn-arabic/'
	},
	{
		id: 'mango',
		name: 'Mango Languages',
		arabic: 'Egyptian, Levantine, Iraqi and Modern Standard',
		method: 'Conversations broken into phrases you repeat',
		bestFor: 'Anyone whose library offers it for free',
		summary: 'One of the few big apps that takes dialects seriously. Check your library first.',
		pickThem:
			'Your public library or university subscribes, which makes it free for you.',
		pickUs:
			'You want Gulf, Saudi or Moroccan Arabic, which Mango doesn’t list. Or you’re ready to answer in your own words: with our AI Tutor, you choose the topic and it replies to what you said.',
		source: 'https://mangolanguages.com/available-languages/'
	},
	{
		id: 'busuu',
		name: 'Busuu',
		arabic: 'One Arabic course, A1 to B2',
		method: 'Short lessons, with feedback from other members',
		bestFor: 'Having fluent speakers look at your answers',
		summary: 'One general Arabic course with a community, or a separate course for each dialect.',
		pickThem:
			'You want real people to correct what you write and say. Busuu’s community of Arabic speakers does that, and we don’t have a community like it.',
		pickUs:
			'You know which dialect you need. Busuu has a single Arabic course. We have a separate one for each dialect, so you don’t learn a word your in-laws never use.',
		source: 'https://www.busuu.com/en/course/learn-arabic-online'
	},
	{
		id: 'kaleela',
		name: 'Kaleela',
		arabic: 'Jordanian/Palestinian, Syrian, Egyptian, Iraqi, Saudi and Modern Standard',
		method: 'Video and audio lessons with exercises',
		bestFor: 'Telling Jordanian from Syrian, or learning on Android',
		summary: 'The closest to us: an app that only teaches Arabic, dialects included.',
		pickThem:
			'You want Jordanian and Syrian taught as separate courses, or you need an Android app from the store. Ours is on iPhone and the web. It also explains things in more languages than English.',
		pickUs:
			'You want to practice talking, not only repeating. You can hold a spoken conversation with our AI Tutor, and in Egyptian and Levantine a voice can lead the whole lesson. We also teach Moroccan and Gulf Arabic.',
		source: 'https://kaleela.com/'
	},
	{
		id: 'playaling',
		name: 'Playaling',
		arabic: 'Levantine, Egyptian, Gulf, Moroccan and Modern Standard videos',
		method: 'Real videos with captions you can look words up in',
		bestFor: 'Training your ear once you know the basics',
		summary: 'A library of real videos, or a course that gets you ready for them.',
		pickThem:
			'You already follow slow, clear Arabic and want to hear how people talk when nobody is teaching. It works well next to a course.',
		pickUs:
			'You’re a beginner, or you understand more than you can say. Our lessons go in order and get you speaking from the first one.',
		source: 'https://playaling.com/dialects/'
	},
	{
		id: 'anki',
		name: 'Anki',
		arabic: 'Whatever you put in it',
		method: 'Flashcards, timed so you see each one before you forget it',
		bestFor: 'People who like building their own decks',
		summary: 'You don’t have to choose. Our decks work in Anki.',
		pickThem:
			'You want full control over your cards and how often you see them. The computer version is free.',
		pickUs:
			'You don’t want to make cards. Tap a word in a story or lesson and it’s saved, then comes back for review on its own. If you prefer Anki, you can download our Arabic decks for it.',
		source: 'https://apps.ankiweb.net/'
	}
];

/** Shown on the page and turned into FAQPage markup by the layout. */
export const COMPARE_FAQS = [
	{
		question: 'What is the best app to learn Arabic?',
		answer:
			'It depends on which Arabic you need. To speak with people, choose an app that teaches their dialect: Parallel Arabic, Pimsleur, Mango Languages and Kaleela all do. For reading, news and formal settings, choose one that teaches Modern Standard Arabic, such as Rosetta Stone or Duolingo. Parallel Arabic teaches both.'
	},
	{
		question: 'Does Duolingo teach Egyptian or Levantine Arabic?',
		answer:
			'No. Duolingo has one Arabic course, which it describes as a less formal, spoken version of Modern Standard Arabic. People will understand you, but it isn’t how they talk to each other.'
	},
	{
		question: 'Does Babbel have Arabic?',
		answer:
			'No. Arabic isn’t on the list of languages Babbel publishes on its site, as of December 2026.'
	},
	{
		question: 'Can I use more than one app?',
		answer:
			'Yes, and many people do. A course for structure, something to listen to and real conversations work well together. Just keep them in the same dialect while you’re starting out, so you’re not learning two words for everything.'
	},
	{
		question: 'Can I try Parallel Arabic for free?',
		answer:
			'Yes. The alphabet, the dictionary, the phrasebook and the demos of our voice-led lessons are free without an account. For the full courses, new subscribers start with a free trial.'
	}
];
