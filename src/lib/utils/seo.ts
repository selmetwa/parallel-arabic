import { GAMES, gameHref, getGame } from '$lib/constants/games';
import { PLANS } from '$lib/constants/pricing';
import { plainRomanisation } from '$lib/utils/romanise';
import { getFeature } from '$lib/constants/features';
import { translatorCopy } from '$lib/constants/translator';

export interface PageMeta {
	title: string;
	description: string;
	image?: string;
	url?: string;
	type?: 'website' | 'article';
	noindex?: boolean;
}

const baseUrl = 'https://www.parallel-arabic.com';
const defaultImage = `${baseUrl}/images/og.png`;
/** Square logo for Organization structured data; Google wants square, not the 1200x630 preview. */
const logoImage = `${baseUrl}/icons/icon-512.png`;

const DIALECTS = [
	'egyptian-arabic',
	'levantine',
	'darija',
	'fusha',
	'iraqi',
	'khaleeji',
	'saudi'
] as const;
type DialectSlug = (typeof DIALECTS)[number];

/** "an Egyptian Arabic story" vs "a Levantine Arabic story". */
function indefiniteArticle(word: string): string {
	return /^[aeiou]/i.test(word) ? 'an' : 'a';
}

export function formatDialectName(dialect: string): string {
	const dialectMap: Record<string, string> = {
		'egyptian-arabic': 'Egyptian Arabic',
		levantine: 'Levantine Arabic',
		darija: 'Moroccan Darija',
		fusha: 'Modern Standard Arabic',
		iraqi: 'Iraqi Arabic',
		khaleeji: 'Gulf Arabic',
		saudi: 'Saudi Arabic'
	};
	return dialectMap[dialect] || dialect;
}

/**
 * Short names for a sentence that lists several dialects, and the name people
 * actually search with: "please in arabic", never "in modern standard arabic".
 */
export const DIALECT_SHORT: Record<string, string> = {
	'egyptian-arabic': 'Egyptian',
	levantine: 'Levantine',
	darija: 'Darija',
	fusha: 'MSA',
	iraqi: 'Iraqi',
	khaleeji: 'Khaleeji',
	saudi: 'Saudi'
};

function searchDialectName(dialect: string): string {
	return dialect === 'fusha' ? 'Arabic' : formatDialectName(dialect);
}

/** "how are you?" → "How Are You?". Splits on spaces only, so "what's" survives. */
function capitaliseWords(text: string): string {
	return text
		.split(' ')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

/** "a, b and c". */
function listWithAnd(items: string[]): string {
	return items.length < 2
		? items.join('')
		: `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The spelling to lead a word page with: the franco one where we have it. */
export function wordRomanisation(word: { franco?: string; transliteration?: string }): string {
	return word.franco || plainRomanisation(word.transliteration ?? '');
}

/**
 * "to finish, end, complete" → "to finish"; "time (countable unit…" → "time";
 * "(extended) family" → "family".
 */
function firstSense(english: string): string {
	return english
		.replace(/^\([^)]*\)\s*/, '')
		.split(/[,;(]/)[0]
		.trim();
}

/** "I-love-you" and "I love you" are the same gloss; saying it twice adds nothing. */
function sameWords(a: string, b: string): boolean {
	const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');
	return letters(a) === letters(b);
}

/** The first candidate short enough to show untruncated, else the shortest one offered. */
function firstThatFits(limit: number, ...candidates: string[]): string {
	return candidates.find((text) => text.length <= limit) ?? candidates[candidates.length - 1];
}

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

/**
 * Phrase pages rank on page one and were clicked 0.35% of the time: the old
 * title gave the whole answer away, and the results page already shows it.
 * This one leads with what a translation box cannot: how many other ways
 * there are to say it.
 */
function phraseTitle(data: any, dialect: string): string {
	// Plain "in Arabic" belongs to the all-dialect hub at /how-to-say/<slug>;
	// the Fusha page competing for it split the ranking between the two.
	const dialectLabel = dialect === 'fusha' ? 'Standard Arabic (Fusha)' : formatDialectName(dialect);
	const head = `"${capitaliseWords(data.english)}" in ${dialectLabel}`;
	const answer = `${head}: ${data.arabic} (${data.transliteration})`;
	if (!data.moreWays) return answer;
	const ways = `${head}: ${data.moreWays + 1} Ways to Say It`;
	return firstThatFits(
		TITLE_LIMIT,
		`${answer} + ${data.moreWays} More Way${data.moreWays > 1 ? 's' : ''}`,
		`${ways}, with Audio`,
		ways
	);
}

function phraseDescription(data: any, dialectName: string): string {
	const answer = `${data.arabic} (${data.transliteration}) is "${data.english}" in ${dialectName}`;
	const extras = [
		data.moreWays ? `${data.moreWays} other way${data.moreWays > 1 ? 's' : ''} to say it` : '',
		data.replies ? `${data.replies} ways to reply` : '',
		'example sentences'
	].filter(Boolean);
	const rest = `Hear it said, with ${listWithAnd(extras)}.`;
	return firstThatFits(
		DESCRIPTION_LIMIT,
		data.literal && !sameWords(data.literal, data.english)
			? `${answer}, literally "${data.literal}". ${rest}`
			: `${answer}. ${rest}`,
		`${answer}. ${rest}`
	);
}

/** Dialect names as the phrase hub's title and description use them. */
const HUB_DIALECT_NAME: Record<string, string> = { ...DIALECT_SHORT, fusha: 'Standard Arabic' };

/**
 * Title and description for /how-to-say/<phrase>, the page aimed at the generic
 * "thank you in arabic" search. `entries` lead with the Standard Arabic one.
 */
export function phraseHubMeta(
	english: string,
	entries: { dialect: string; arabicPlain: string; transliteration: string }[]
): { title: string; description: string } {
	const head = `"${capitaliseWords(english)}" in Arabic`;
	const [lead, ...rest] = entries;
	const others = rest.length;
	const title = firstThatFits(
		TITLE_LIMIT,
		`${head}: ${lead.arabicPlain} (${lead.transliteration}) + ${others} Dialects`,
		`${head}: ${entries.length} Dialects, with Audio`,
		`${head}: ${entries.length} Dialects`
	);

	const said = (entry: (typeof entries)[number]) =>
		`${entry.arabicPlain} (${entry.transliteration}) in ${HUB_DIALECT_NAME[entry.dialect] ?? entry.dialect}`;
	const candidates = [3, 2, 1].map((shown) => {
		const listed = entries.slice(0, shown).map(said);
		const remaining = entries.length - shown;
		const tail = remaining > 0 ? ` and ${remaining} more dialects` : '';
		return `How to say "${english}" in Arabic: ${listed.join(', ')}${tail}, with audio.`;
	});
	return { title, description: firstThatFits(DESCRIPTION_LIMIT, ...candidates) };
}

/**
 * Leads with the romanised spelling because that is what gets searched:
 * "baba in arabic", "barra meaning in arabic".
 */
function wordTitle(data: any, dialectName: string): string {
	const base = `${capitaliseWords(data.romanised)} (${data.arabic}) Meaning in ${dialectName}: "${capitaliseWords(
		firstSense(data.english)
	)}"`;
	return firstThatFits(TITLE_LIMIT, `${base} + ${data.exampleCount} Examples`, base);
}

function wordDescription(data: any, dialectName: string): string {
	const others: string[] = data.otherDialectNames ?? [];
	const answer = `${data.arabic} (${data.romanised}) means "${firstSense(data.english)}" in ${dialectName}.`;
	const examples = `read ${data.exampleCount} real sentences that use it`;
	return firstThatFits(
		DESCRIPTION_LIMIT,
		others.length
			? `${answer} Hear it pronounced, ${examples} and see the same word in ${listWithAnd(others)}.`
			: `${answer} Hear it pronounced and ${examples}, each taken from a story.`,
		`${answer} Hear it pronounced and ${examples}.`
	);
}

/**
 * Per-dialect copy. The four dialect landing pages previously shared one
 * description template, which made them near-duplicates of each other.
 */
const DIALECT_META: Record<DialectSlug, { title: string; description: string }> = {
	'egyptian-arabic': {
		title: 'Egyptian Arabic: Learn to Speak Masri with Audio Lessons',
		description:
			'Egyptian Arabic (Masri) is the most widely understood Arabic dialect. Learn to speak it with daily lessons, stories with audio and speaking practice.'
	},
	levantine: {
		title: 'Levantine Arabic: Learn to Speak Shami (Lebanese, Syrian)',
		description:
			'Levantine Arabic (Shami) is spoken in Lebanon, Syria, Jordan and Palestine. Learn to speak it with daily lessons, phrases with audio and stories.'
	},
	darija: {
		title: 'Darija: Learn the Moroccan Arabic Language Online',
		description:
			'Learn Moroccan Arabic (Darija): everyday phrases with audio, lessons, graded stories and a vocabulary explorer with Amazigh and French loanwords.'
	},
	fusha: {
		title: 'Learn Modern Standard Arabic (Fusha): Lessons & Reading',
		description:
			'Learn Fusha, Modern Standard Arabic: the written Arabic of news, books and the Quran. Lessons, graded reading, vocabulary and common phrases with audio.'
	},
	iraqi: {
		title: 'Learn Iraqi Arabic (Baghdadi) Online: Lessons & Phrases',
		description:
			'Learn Iraqi Arabic, the Baghdadi dialect of Iraq. Structured lessons from A1 to B2, everyday phrases with audio, verb tables, games and speaking practice.'
	},
	khaleeji: {
		title: 'Gulf Arabic (Khaleeji): Learn to Speak It, Lessons & Phrases',
		description:
			'Gulf Arabic (Khaleeji) is spoken in the UAE, Kuwait, Qatar, Bahrain and Oman. Learn to speak it with lessons from A1 to B2 and phrases with audio.'
	},
	saudi: {
		title: 'Learn Saudi Arabic (Hijazi) Online: Lessons & Phrases',
		description:
			'Learn Saudi Arabic in the Hijazi dialect of Jeddah, Mecca and Medina. Structured lessons from A1 to B2, everyday phrases with audio, verb tables and games.'
	}
};

/**
 * Paths that must never be indexed: private, per-user, transactional, or
 * legacy duplicates. Matched as prefixes.
 */
const NOINDEX_PREFIXES = [
	'/profile',
	'/review',
	'/history',
	'/leaderboard',
	'/map',
	'/self-study',
	'/challenge',
	'/login',
	'/signup',
	'/auth',
	'/password-reset',
	'/admin-panel',
	'/classroom',
	'/assignments',
	'/email-sender',
	'/generate-lesson',
	'/lessons-new',
	'/lessons/custom',
	'/videos-new',
	'/watch',
	'/about-old',
	'/pricing/checkout',
	'/pricing/canceled',
	'/pricing/error',
	'/pricing/subscribed',
	'/paywall',
	'/learn/game/play'
];

export function isNoindexPath(pathname: string): boolean {
	const path = pathname.replace(/\/+$/, '') || '/';
	return NOINDEX_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
}

/** Meta for one of the games under /learn/game, from its entry in GAMES. */
function gamePageMeta(slug: string | undefined): PageMeta {
	const game = slug ? getGame(slug) : undefined;
	if (!game) {
		return {
			title: 'Arabic Games | Parallel Arabic',
			description: 'Free Arabic word games in seven dialects.',
			url: `${baseUrl}/learn/game`,
			type: 'website'
		};
	}
	return {
		title: game.seo.title,
		description: game.seo.description,
		url: `${baseUrl}${gameHref(game.slug)}`,
		type: 'website'
	};
}

/** Meta for one of the /features landing pages, from its entry in FEATURES. */
function featurePageMeta(slug: string | undefined): PageMeta {
	const feature = slug ? getFeature(slug) : undefined;
	if (!feature) {
		return {
			title: 'Features | Parallel Arabic',
			description: 'Everything Parallel Arabic does to help you learn Arabic dialects.',
			url: `${baseUrl}/features`,
			type: 'website'
		};
	}
	return {
		title: feature.seo.title,
		description: feature.seo.description,
		// The hero screenshot previews the feature better than the site banner
		// (social previews can't show an SVG, so those keep the banner).
		...(!feature.hero.src.endsWith('.svg') && { image: `${baseUrl}${feature.hero.src}` }),
		url: `${baseUrl}/features/${feature.slug}`,
		type: 'website'
	};
}

export function getPageMeta(page: string, data?: any): PageMeta {
	const dialectSlug = (data?.dialect ?? '') as string;
	const dialectName = formatDialectName(dialectSlug);

	const pages: Record<string, PageMeta> = {
		home: {
			title: 'Parallel Arabic - Learn Arabic Dialects with an AI Tutor',
			description:
				'Learn Egyptian, Levantine, Moroccan Darija, Iraqi, Gulf and Saudi Arabic, or Modern Standard Arabic, through interactive lessons, graded stories, and spaced repetition. Practise speaking with an AI Arabic tutor.',
			url: baseUrl,
			type: 'website'
		},
		about: {
			title: 'About Parallel Arabic - Why We Teach Arabic Dialects',
			description:
				'Parallel Arabic teaches the Arabic people actually speak. Read why we built a platform around Egyptian, Levantine, Darija, Iraqi, Gulf, Saudi and Fusha side by side, and who makes it.',
			url: `${baseUrl}/about`,
			type: 'website'
		},
		tutor: {
			title: 'AI Arabic Tutor - Speak Arabic with AI, Free to Try',
			description:
				'Talk to an AI Arabic tutor that answers out loud and corrects your mistakes as you go. Speak Egyptian, Levantine or Modern Standard Arabic. Free to try.',
			url: `${baseUrl}/tutor`,
			type: 'website'
		},
		compare: {
			title: 'Best App to Learn Arabic? Duolingo, Pimsleur & More Compared',
			description:
				'Which Arabic does each app teach? Compare Parallel Arabic with Duolingo, Pimsleur, Rosetta Stone, Mango, Busuu and Kaleela, and see when to pick each one.',
			url: `${baseUrl}/compare`,
			type: 'website'
		},
		'speak-arabic-with-ai': {
			title: 'Speak Arabic with AI: Voice-Led Egyptian & Levantine Lessons',
			description:
				'Speak Arabic with AI that leads the lesson. A voice explains each phrase in English, waits while you say it and checks what it heard. Try the Egyptian and Levantine demos.',
			url: `${baseUrl}/speak-arabic-with-ai`,
			type: 'website'
		},
		keyboard: {
			title: 'Arabic Keyboard Online: Type with Diacritics (Harakat), Free',
			description:
				'A free online Arabic keyboard. Type Arabic from an English keyboard, add harakat (fatha, kasra, damma, shadda, sukun, tanween) and copy the text. No download.',
			url: `${baseUrl}/keyboard`,
			type: 'website'
		},
		'for-tutors': {
			title: 'Classroom for Arabic Tutors (Beta): Turn Class Notes into Homework',
			description:
				'A free workspace for Arabic tutors. Upload the doc from your class and get a clean lesson sheet, graded practice for each student and a report on how they did. Egyptian, Levantine, Darija, Gulf, Iraqi, Saudi and Fusha.',
			url: `${baseUrl}/for-tutors`,
			type: 'website'
		},
		tutors: {
			title: 'Online Arabic Tutors: Fusha & Egyptian Arabic Teachers | Parallel Arabic',
			description:
				'One-to-one Arabic lessons online with qualified teachers of Modern Standard Arabic (Fusha) and Egyptian Arabic. Read how each tutor teaches and their qualifications, then message them directly.',
			url: `${baseUrl}/tutors`,
			type: 'website'
		},
		'mobile-app': {
			title: 'Arabic Learning App for iPhone & iPad - Parallel Arabic',
			description:
				'An Arabic learning app for the dialects people really speak: Egyptian, Levantine, Moroccan, Iraqi, Gulf and Saudi Arabic, plus Fusha. Lessons, graded stories and an AI tutor. Free on the App Store; installs on Android from the web.',
			url: `${baseUrl}/mobile-app`,
			type: 'website'
		},
		game: {
			title: `Arabic Games Online - ${GAMES.length} Free Word Games to Learn Arabic`,
			description: `${GAMES.length} Arabic games online: word scramble, memory pairs, a daily word puzzle, listening rounds and 3D scenes. Seven dialects, free to try, no sign-up.`,
			url: `${baseUrl}/learn/game`,
			type: 'website'
		},
		'game-quiz': {
			title: 'Arabic Vocabulary Quiz - Multiple Choice, Listening & Speaking | Parallel Arabic',
			description:
				'An Arabic vocabulary quiz built fresh each time, in your dialect and at your level. Answer by reading, listening or speaking, in words or whole sentences.',
			url: `${baseUrl}/learn/game/quiz`,
			type: 'website'
		},
		'game-page': gamePageMeta(data?.slug),
		features: {
			title: 'Features - How Parallel Arabic Helps You Learn Arabic | Parallel Arabic',
			description:
				'Every Parallel Arabic feature in one place: the AI Tutor, graded stories, tap-to-translate, a structured course, spaced repetition, pronunciation and writing practice, verb drills and dialect comparison.',
			url: `${baseUrl}/features`,
			type: 'website'
		},
		'feature-page': featurePageMeta(data?.slug),
		alphabet: {
			title: 'Interactive Arabic Alphabet - Learn All 28 Letters | Parallel Arabic',
			description:
				'Learn the 28 Arabic letters in six short lessons. Hear each letter, see its shapes at the start, middle and end of a word, and read, write and say a word with it in your dialect.',
			url: `${baseUrl}/alphabet`,
			type: 'website'
		},
		'alphabet-learn': {
			title: 'Learn the Arabic Letters One by One | Parallel Arabic',
			description:
				'Work through the Arabic alphabet letter by letter with audio, connecting forms and pronunciation notes for each of the 28 letters.',
			url: `${baseUrl}/alphabet/learn`,
			type: 'website'
		},
		'alphabet-practice': {
			title: 'Arabic Alphabet Practice - Test Your Letter Recognition | Parallel Arabic',
			description:
				'Practise the Arabic alphabet: recognise letters by sight and sound, and drill the forms letters take at the start, middle and end of a word.',
			url: `${baseUrl}/alphabet/practice`,
			type: 'website'
		},
		'alphabet-practice-handwriting': {
			title: 'Arabic Handwriting Practice - Write the Letters | Parallel Arabic',
			description:
				'Practise writing Arabic letters by hand in the browser. Trace each of the 28 letters in every connecting form and check your stroke order.',
			url: `${baseUrl}/alphabet/practice/handwriting`,
			type: 'website'
		},
		'alphabet-practice-keyboard': {
			title: 'Arabic Typing Practice - Learn the Arabic Keyboard | Parallel Arabic',
			description:
				'Learn where the Arabic letters sit on the keyboard and build typing speed with guided drills.',
			url: `${baseUrl}/alphabet/practice/keyboard`,
			type: 'website'
		},
		lessons: {
			title: data?.dialect
				? `${dialectName} Lessons - Learn ${dialectName} Step by Step | Parallel Arabic`
				: 'Arabic Lessons - All Dialects | Parallel Arabic',
			description: data?.dialect
				? `Interactive ${dialectName} lessons covering vocabulary, grammar and conversation, ordered so each one builds on the last.`
				: 'Interactive Arabic lessons for every dialect. Vocabulary, grammar and conversation practice in Egyptian, Levantine, Moroccan Darija, Iraqi, Gulf, Saudi and Modern Standard Arabic.',
			url: `${baseUrl}/lessons${data?.dialect ? `/${data.dialect}` : ''}`,
			type: 'website'
		},
		lesson: {
			// Lesson titles already name the dialect, so the old "- Arabic Lesson |
			// Parallel Arabic" suffix only pushed them past what a result shows.
			title: data?.title
				? firstThatFits(
						TITLE_LIMIT,
						data.level ? `${data.title} (${capitaliseWords(data.level)} Lesson)` : data.title,
						data.title
					)
				: 'Arabic Lesson | Parallel Arabic',
			// No lesson has a stored description, so every one shared the fallback.
			description:
				data?.description ||
				(data?.title
					? `An interactive ${data.level ? `${data.level} ` : ''}${dialectName} lesson: ${data.title}. Vocabulary, grammar notes and conversation practice.`
					: 'Learn Arabic through an interactive lesson with vocabulary, grammar notes and conversation practice.'),
			url: data?.id ? `${baseUrl}/lessons/${data.id}` : `${baseUrl}/lessons`,
			type: 'article'
		},
		'lessons-structured': {
			title: data?.dialect
				? `${dialectName} Curriculum - Structured Course | Parallel Arabic`
				: 'Structured Arabic Curriculum - Beginner to Fluent | Parallel Arabic',
			description: data?.dialect
				? `A structured ${dialectName} curriculum that takes you from the alphabet to real conversation, module by module.`
				: 'A structured Arabic curriculum, module by module, from the alphabet to real conversation. Available for Egyptian, Levantine, Darija, Iraqi, Gulf, Saudi and Fusha.',
			url: `${baseUrl}/lessons/structured${data?.dialect ? `/${data.dialect}` : ''}`,
			type: 'website'
		},
		review: {
			title: 'Review Vocabulary - Arabic Spaced Repetition | Parallel Arabic',
			description:
				'Review and practise Arabic vocabulary with spaced repetition. Master words through active recall and improve your retention.',
			url: `${baseUrl}/review`,
			type: 'website',
			noindex: true
		},
		import: {
			title: 'Import Vocabulary - Add Words to Your Review Deck | Parallel Arabic',
			description:
				'Import Arabic vocabulary into your review deck from categories or a CSV/TXT upload.',
			url: `${baseUrl}/review/import`,
			type: 'website',
			noindex: true
		},
		stories: {
			title: data?.dialect
				? `${dialectName} Stories - Graded Reading Practice | Parallel Arabic`
				: 'Arabic Stories - Graded Reading with Translations | Parallel Arabic',
			description: data?.dialect
				? `Read short ${dialectName} stories with transliteration and English side by side. Build reading comprehension and pick up vocabulary in context.`
				: 'Read short Arabic stories with transliteration and English side by side, in Egyptian, Levantine, Moroccan Darija and Modern Standard Arabic. Every story comes with a vocabulary glossary.',
			url: `${baseUrl}/stories${data?.dialect ? `/${data.dialect}` : ''}`,
			type: 'website'
		},
		story: {
			title: data?.title
				? `${data.title} - Arabic Story | Parallel Arabic`
				: 'Arabic Story | Parallel Arabic',
			description:
				data?.description ||
				'Read an Arabic story with transliteration, English translation and a vocabulary glossary.',
			url: data?.id ? `${baseUrl}/stories/${data.id}` : `${baseUrl}/stories`,
			type: 'article'
		},
		generated_story: {
			title: data?.title ? `${data.title} | Parallel Arabic` : 'Arabic Story | Parallel Arabic',
			description:
				data?.description ||
				'Read this Arabic story with transliteration, English translation and a word-by-word glossary.',
			url: data?.id ? `${baseUrl}/generated_story/${data.id}` : `${baseUrl}/stories`,
			type: 'article'
		},
		vocabulary: {
			title: 'Arabic Vocabulary Explorer - Search Words by Dialect | Parallel Arabic',
			description:
				'Browse and search Arabic vocabulary across Egyptian, Levantine, Moroccan Darija and Modern Standard Arabic. Filter by category, hear each word, and save it to your review deck.',
			url: `${baseUrl}/vocabulary`,
			type: 'website'
		},
		sentences: {
			title: 'Arabic Sentence Practice - Build Sentences Word by Word | Parallel Arabic',
			description:
				'Practise Arabic sentences: reorder the words, type them out, and check yourself against the translation. Available in seven Arabic dialects.',
			url: `${baseUrl}/sentences`,
			type: 'website'
		},
		speak: {
			title: 'Arabic Speaking Practice - Say It and Get Scored | Parallel Arabic',
			description:
				'Practise speaking Arabic out loud. Record yourself, and get instant feedback on whether you were understood, in seven Arabic dialects.',
			url: `${baseUrl}/speak`,
			type: 'website'
		},
		videos: {
			title: 'Arabic Learning Videos - Listen to Native Speakers | Parallel Arabic',
			description:
				'Watch Arabic videos with transcripts and translations. Train your listening comprehension on real speech in Egyptian, Levantine, Darija and Fusha.',
			url: `${baseUrl}/videos`,
			type: 'website'
		},
		conjugations: {
			title: 'Arabic Verb Conjugation Practice - All Tenses | Parallel Arabic',
			description:
				'Practise Arabic verb conjugation across past, present and future. Drill any verb in Egyptian, Levantine, Moroccan Darija, Iraqi, Gulf, Saudi or Modern Standard Arabic.',
			url: `${baseUrl}/conjugations`,
			type: 'website'
		},
		'dialect-conjugations': {
			title: `${dialectName} Verb Conjugation Tables - Every Tense`,
			description: `Full ${dialectName} conjugation tables for the most common verbs. Past, present and future, affirmative and negative, with transliteration and English for every form.`,
			url: `${baseUrl}/${dialectSlug}/conjugations`,
			type: 'website'
		},
		'conjugation-verb': {
			title: data?.arabic
				? `${data.arabic} (${data.transliteration}) - "${data.english}" in ${dialectName} | Conjugation Table`
				: `${dialectName} Verb Conjugation | Parallel Arabic`,
			description: data?.arabic
				? `How to conjugate ${data.arabic} (${data.transliteration}), "${data.english}", in ${dialectName}. Complete past, present and future tables, affirmative and negative, with transliteration and English for every form.`
				: `Complete ${dialectName} conjugation tables with transliteration and English for every form.`,
			url: data?.slug
				? `${baseUrl}/${dialectSlug}/conjugations/${data.slug}`
				: `${baseUrl}/${dialectSlug}/conjugations`,
			type: 'article'
		},
		comparison: {
			title: data?.a
				? `${formatDialectName(data.a)} vs ${formatDialectName(data.b)} - What's the Difference?`
				: 'Arabic Dialects Compared | Parallel Arabic',
			description: data?.a
				? `${formatDialectName(data.a)} and ${formatDialectName(
						data.b
					)} compared: pronunciation, verb prefixes, negation, question words, and the same everyday phrases side by side. Which one should you learn?`
				: 'How the Arabic dialects differ, and which one to learn.',
			url: data?.slug ? `${baseUrl}/${data.slug}` : baseUrl,
			type: 'article'
		},
		words: {
			title: `${dialectName} Words - Common Vocabulary with Examples`,
			description: `Common ${dialectName} words with audio, transliteration and real example sentences taken from graded stories, so you see each word in context rather than on a flashcard.`,
			url: `${baseUrl}/${dialectSlug}/word`,
			type: 'website'
		},
		word: {
			// Every entry in this map is built on every call, so this one is also
			// evaluated with a phrase's or a verb's data; `romanised` marks a word.
			title: data?.romanised
				? wordTitle(data, searchDialectName(dialectSlug))
				: `${dialectName} Words | Parallel Arabic`,
			description: data?.romanised
				? wordDescription(data, dialectName)
				: `Common ${dialectName} words with audio and examples.`,
			url: data?.slug
				? `${baseUrl}/${dialectSlug}/word/${data.slug}`
				: `${baseUrl}/${dialectSlug}/word`,
			type: 'article'
		},
		'vocabulary-hub': {
			title: 'Egyptian Arabic Vocabulary - Word Lists by Topic with Audio | Parallel Arabic',
			description:
				'Egyptian Arabic vocabulary grouped by topic: numbers, food, family, colors, time and more. Every word with Arabic script, tashkeel, transliteration, franco spelling and real example sentences. Free practice on every list.',
			url: `${baseUrl}/egyptian-arabic/vocabulary`,
			type: 'website'
		},
		'vocabulary-topic': {
			title: data?.label
				? data.slug === 'most-common'
					? `The ${Number(
							data.count
						).toLocaleString()} Most Common Egyptian Arabic Words | Parallel Arabic`
					: `${data.label} in Egyptian Arabic - ${data.count} Words with Audio | Parallel Arabic`
				: 'Egyptian Arabic Vocabulary | Parallel Arabic',
			description: data?.label
				? `${data.count} Egyptian Arabic words for ${String(
						data.label
					).toLowerCase()}, ordered by how often they come up. Arabic script with tashkeel, how to say each one, the franco spelling, and real example sentences. Free speaking and multiple-choice practice.`
				: 'Egyptian Arabic vocabulary by topic, with audio and examples.',
			url: data?.slug
				? `${baseUrl}/egyptian-arabic/vocabulary/${data.slug}`
				: `${baseUrl}/egyptian-arabic/vocabulary`,
			type: 'article'
		},
		pronunciation: {
			title: 'Egyptian Arabic Pronunciation - How Masri Actually Sounds | Parallel Arabic',
			description:
				'The six sound changes that separate Egyptian Arabic from Modern Standard Arabic: ج as a hard g, ق as a glottal stop, the "th" letters, ع and ح, the emphatic letters and the b- prefix. With audio and free speaking practice.',
			url: `${baseUrl}/egyptian-arabic/pronunciation`,
			type: 'article'
		},
		beginners: {
			title: 'How to Learn Egyptian Arabic - A Beginner Path, Step by Step',
			description:
				'A step-by-step path for learning Egyptian Arabic from scratch: the alphabet, the sounds Egyptian changes, the first hundred words, whole phrases, the present tense, then speaking. Each step links to a free page that teaches it.',
			url: `${baseUrl}/egyptian-arabic/beginners`,
			type: 'article'
		},
		phrases: {
			title: `${dialectName} Phrases - How to Say the Everyday Things | Parallel Arabic`,
			description: `A ${dialectName} phrasebook: hello, how are you, thank you, happy birthday and the rest of the everyday phrases, each with Arabic script, tashkeel, transliteration and audio.`,
			url: `${baseUrl}/${dialectSlug}/phrases`,
			type: 'website'
		},
		translator: {
			title: `${translatorCopy(dialectSlug).title} | Parallel Arabic`,
			description: translatorCopy(dialectSlug).description,
			url: `${baseUrl}/${dialectSlug}/translator`,
			type: 'website'
		},
		phrase: {
			title: data?.arabic
				? phraseTitle(data, dialectSlug)
				: `${dialectName} Phrases | Parallel Arabic`,
			description: data?.arabic
				? phraseDescription(data, dialectName)
				: `How to say the everyday phrases in ${dialectName}.`,
			url: data?.slug
				? `${baseUrl}/${dialectSlug}/phrases/${data.slug}`
				: `${baseUrl}/${dialectSlug}/phrases`,
			type: 'article'
		},
		'dialect-vocab': {
			title: data?.section
				? `${dialectName} Vocabulary: ${data.section} | Parallel Arabic`
				: `${dialectName} Vocabulary Lists by Topic | Parallel Arabic`,
			description: data?.section
				? `${dialectName} words for ${data.section}, with transliteration, English and audio. Learn them, then save them to your review deck.`
				: `${dialectName} vocabulary organised by topic: verbs, food, family, travel and more. Every word with transliteration, English and audio.`,
			url: `${baseUrl}/${dialectSlug}/vocab${data?.sectionPath ? `/${data.sectionPath}` : ''}`,
			type: 'website'
		},
		'dialect-write': {
			title: data?.section
				? `Write in ${dialectName}: ${data.section} | Parallel Arabic`
				: `${dialectName} Writing Practice | Parallel Arabic`,
			description: data?.section
				? `Practise writing ${dialectName} on the topic of ${data.section}. Type the Arabic, check it against the answer, and build spelling accuracy.`
				: `Practise writing ${dialectName} by topic. Type the Arabic from the English prompt and check your spelling.`,
			url: `${baseUrl}/${dialectSlug}/write${data?.sectionPath ? `/${data.sectionPath}` : ''}`,
			type: 'website'
		},
		dialect: {
			title:
				DIALECT_META[dialectSlug as DialectSlug]?.title ??
				`Learn ${dialectName} Online | Parallel Arabic`,
			description:
				DIALECT_META[dialectSlug as DialectSlug]?.description ??
				`Learn ${dialectName} with interactive lessons, graded stories, a vocabulary explorer and AI conversation practice.`,
			url: `${baseUrl}/${dialectSlug}`,
			type: 'website'
		},
		learn: {
			title: 'Learn Arabic - Lessons, Alphabet and Vocabulary | Parallel Arabic',
			description:
				'Everything for learning Arabic in one place: the alphabet, structured lessons, vocabulary by topic, and games. Pick your dialect and start.',
			url: `${baseUrl}/learn`,
			type: 'website'
		},
		practice: {
			title: 'Practise Arabic - Reading, Writing, Speaking and Review | Parallel Arabic',
			description:
				'Practise the Arabic you have learned: graded stories, sentence building, speaking drills and spaced-repetition review.',
			url: `${baseUrl}/practice`,
			type: 'website'
		},
		explore: {
			title: 'Explore Arabic - Videos, Stories and the AI Tutor | Parallel Arabic',
			description:
				'Explore Arabic beyond the lesson plan: native-speaker videos, generated stories on any topic, and open conversation with the AI tutor.',
			url: `${baseUrl}/explore`,
			type: 'website'
		},
		'anki-decks': {
			title: 'Free Arabic Anki Decks - Alphabet & Vocabulary Downloads | Parallel Arabic',
			description:
				'Download free Arabic Anki decks: the Arabic alphabet, and vocabulary decks for Egyptian, Levantine, Moroccan Darija and Modern Standard Arabic. Export your own saved words too.',
			url: `${baseUrl}/anki-decks`,
			type: 'website'
		},
		faq: {
			title: 'Frequently Asked Questions - Parallel Arabic',
			description:
				'Answers to common questions about Parallel Arabic: which dialect to learn, how the platform works, subscription details, and study tips.',
			url: `${baseUrl}/faq`,
			type: 'website'
		},
		testimonials: {
			title: 'Testimonials - What Learners Say About Parallel Arabic',
			description:
				'Unedited messages from people learning Egyptian, Levantine, Moroccan and other Arabic dialects with Parallel Arabic.',
			url: `${baseUrl}/testimonials`,
			type: 'website'
		},
		support: {
			title: 'Support - Get Help with Parallel Arabic',
			description:
				'Get help with your Parallel Arabic account, subscription, or a problem with the app.',
			url: `${baseUrl}/support`,
			type: 'website'
		},
		pricing: {
			title: `Parallel Arabic Pricing - Free Plan or Premium from ${PLANS.annual.perMonth}`,
			description: `Parallel Arabic is free to start. Premium is ${PLANS.monthly.price} or ${PLANS.annual.price} and unlocks every lesson, story and game in seven varieties of Arabic, plus the AI Tutor.`,
			url: `${baseUrl}/pricing`,
			type: 'website'
		},
		privacy: {
			title: 'Privacy Policy - Parallel Arabic',
			description: 'How Parallel Arabic collects, uses and protects your data.',
			url: `${baseUrl}/privacy`,
			type: 'website'
		},
		blog: {
			title: 'Blog | Parallel Arabic',
			description:
				'Notes on learning Arabic: pronunciation, dialects, and the small things that make Egyptian Arabic click.',
			url: `${baseUrl}/blog`,
			type: 'website'
		},
		blogPost: {
			title: data?.title
				? firstThatFits(TITLE_LIMIT, `${data.title} | Parallel Arabic`, data.title)
				: 'Blog | Parallel Arabic',
			description: data?.description || 'Notes on learning Arabic from Parallel Arabic.',
			url: data?.url || `${baseUrl}/blog`,
			type: 'article'
		}
	};

	const meta = pages[page] || {
		title: 'Parallel Arabic - Learn Arabic Dialects with an AI Tutor',
		description:
			'Master Arabic dialects through interactive lessons, graded stories, and vocabulary practice.',
		url: baseUrl,
		type: 'website'
	};

	return {
		...meta,
		image: meta.image || defaultImage
	};
}

/**
 * Map a pathname to a `getPageMeta` key plus the data that key needs.
 * Returns null when no key matches, so the caller can fall back to a
 * self-referencing canonical instead of pointing at the homepage.
 */
export function resolvePageKey(
	pathname: string
): { key: string; data: Record<string, unknown> } | null {
	const path = pathname.replace(/\/+$/, '') || '/';
	const parts = path.split('/').filter(Boolean);
	const dialect = parts.find((p) => (DIALECTS as readonly string[]).includes(p));

	if (path === '/') return { key: 'home', data: {} };

	// Dialect-scoped routes: /{dialect}, /{dialect}/conjugations[/verb], /{dialect}/vocab[/section], /{dialect}/write[/section]
	if (dialect && parts[0] === dialect) {
		if (parts.length === 1) return { key: 'dialect', data: { dialect } };
		if (parts[1] === 'conjugations') {
			return parts.length === 2
				? { key: 'dialect-conjugations', data: { dialect } }
				: { key: 'conjugation-verb', data: { dialect, slug: parts[2] } };
		}
		// Vocabulary topics, pronunciation and the beginner path are Egyptian-only
		// for now, and their copy names Egyptian explicitly. Matching them for
		// every dialect would give a future /levantine/vocabulary the wrong title.
		if (dialect === 'egyptian-arabic') {
			if (parts[1] === 'vocabulary') {
				return parts.length === 2
					? { key: 'vocabulary-hub', data: { dialect } }
					: { key: 'vocabulary-topic', data: { dialect, slug: parts[2] } };
			}
			if (parts[1] === 'pronunciation' && parts.length === 2) {
				return { key: 'pronunciation', data: { dialect } };
			}
			if (parts[1] === 'beginners' && parts.length === 2) {
				return { key: 'beginners', data: { dialect } };
			}
		}
		if (parts[1] === 'word') {
			return parts.length === 2
				? { key: 'words', data: { dialect } }
				: { key: 'word', data: { dialect, slug: parts[2] } };
		}
		if (parts[1] === 'translator' && parts.length === 2) {
			return { key: 'translator', data: { dialect } };
		}
		if (parts[1] === 'phrases') {
			return parts.length === 2
				? { key: 'phrases', data: { dialect } }
				: { key: 'phrase', data: { dialect, slug: parts[2] } };
		}
		if (parts[1] === 'vocab' || parts[1] === 'write') {
			const key = parts[1] === 'vocab' ? 'dialect-vocab' : 'dialect-write';
			return {
				key,
				data: { dialect, sectionPath: parts[2], section: parts[2] ? unslug(parts[2]) : undefined }
			};
		}
		if (parts[1] === 'stories') {
			return parts.length === 2
				? { key: 'stories', data: { dialect } }
				: { key: 'story', data: { dialect, id: parts[2] } };
		}
	}

	// /<dialect>-vs-<dialect> comparison pages
	if (parts.length === 1 && /-vs-/.test(parts[0])) {
		const [a, b] = parts[0].split('-vs-');
		if (
			(DIALECTS as readonly string[]).includes(a) &&
			(DIALECTS as readonly string[]).includes(b)
		) {
			return { key: 'comparison', data: { a, b, slug: parts[0] } };
		}
	}

	if (path === '/lessons') return { key: 'lessons', data: {} };
	if (path === '/lessons/structured') return { key: 'lessons-structured', data: {} };
	if (parts[0] === 'lessons' && parts[1] === 'structured') {
		return { key: 'lessons-structured', data: { dialect: parts[2] } };
	}
	if (parts[0] === 'lessons' && parts.length === 2)
		return { key: 'lesson', data: { id: parts[1] } };

	if (path === '/stories') return { key: 'stories', data: {} };
	if (parts[0] === 'stories' && parts.length === 2) return { key: 'story', data: { id: parts[1] } };
	if (parts[0] === 'generated_story') return { key: 'generated_story', data: { id: parts[1] } };

	if (path === '/review/import') return { key: 'import', data: {} };
	if (parts[0] === 'review') return { key: 'review', data: {} };

	if (path === '/alphabet') return { key: 'alphabet', data: {} };
	if (path === '/alphabet/learn') return { key: 'alphabet-learn', data: {} };
	if (path === '/alphabet/practice') return { key: 'alphabet-practice', data: {} };
	if (path === '/alphabet/practice/handwriting')
		return { key: 'alphabet-practice-handwriting', data: {} };
	if (path === '/alphabet/practice/keyboard')
		return { key: 'alphabet-practice-keyboard', data: {} };

	if (parts[0] === 'learn' && parts[1] === 'game') {
		if (parts.length === 2) return { key: 'game', data: {} };
		if (parts.length === 3 && parts[2] === 'quiz') return { key: 'game-quiz', data: {} };
		if (parts.length === 3 && getGame(parts[2]))
			return { key: 'game-page', data: { slug: parts[2], gameName: getGame(parts[2])!.name } };
		// /learn/game/play stays unmapped; it is noindex via NOINDEX_PREFIXES.
		return null;
	}
	if (path === '/scenarios')
		return { key: 'game-page', data: { slug: 'scenarios', gameName: getGame('scenarios')!.name } };
	if (parts[0] === 'features') {
		if (parts.length === 1) return { key: 'features', data: {} };
		if (parts.length === 2 && getFeature(parts[1]))
			return { key: 'feature-page', data: { slug: parts[1], featureName: getFeature(parts[1])!.name } };
		return null;
	}
	if (path === '/blog') return { key: 'blog', data: {} };
	if (parts[0] === 'blog') return { key: 'blogPost', data: {} };

	const simple: Record<string, string> = {
		'/tutor': 'tutor',
		'/speak-arabic-with-ai': 'speak-arabic-with-ai',
		'/compare': 'compare',
		'/keyboard': 'keyboard',
		'/mobile-app': 'mobile-app',
		'/for-tutors': 'for-tutors',
		'/tutors': 'tutors',
		'/vocabulary': 'vocabulary',
		'/sentences': 'sentences',
		'/speak': 'speak',
		'/videos': 'videos',
		'/conjugations': 'conjugations',
		'/learn': 'learn',
		'/practice': 'practice',
		'/explore': 'explore',
		'/anki-decks': 'anki-decks',
		'/about': 'about',
		'/faq': 'faq',
		'/testimonials': 'testimonials',
		'/support': 'support',
		'/pricing': 'pricing',
		'/privacy': 'privacy'
	};
	if (simple[path]) return { key: simple[path], data: {} };

	return null;
}

function unslug(slug: string): string {
	return slug.replace(/-/g, ' ');
}

/**
 * Flatten the shapes route `load` functions return (`{ lesson }`, `{ storyData }`,
 * `{ blogPost }`, …) into the flat `{ title, description, id }` that `getPageMeta`
 * expects. Lives here rather than in the layout so it can be unit-tested.
 */
export function deriveRouteData(key: string, data: any): Record<string, unknown> {
	if (!data) return {};

	// Any route that returns `faqs` gets FAQPage markup, so the field has to
	// survive this function. This used to be a hardcoded list of three keys,
	// which silently dropped faqs from any route added later.
	const shared = Array.isArray(data.faqs) && data.faqs.length ? { faqs: data.faqs } : {};

	if (key === 'lesson' && data.lesson) {
		return {
			...shared,
			title: data.lesson.title || data.lesson.title_arabic,
			description: data.lesson.description,
			id: data.lesson.id,
			level: data.lesson.level,
			dialect: data.lesson.dialect
		};
	}

	if (key === 'vocabulary-topic' && data.topic) {
		return {
			...shared,
			// The whole topic goes through so the DefinedTermSet can list its terms.
			topic: data.topic,
			slug: data.topic.slug,
			label: data.topic.label,
			count: data.topic.words?.length ?? 0
		};
	}

	if (key === 'story' && data.story && !Array.isArray(data.story)) {
		return {
			...shared,
			title: data.story.title,
			description: data.story.description,
			id: data.story.id
		};
	}

	if (key === 'generated_story' && data.storyData) {
		const storyBody = data.storyData.story_body;
		const englishTitle = storyBody?.title?.english || '';
		const arabicTitle = storyBody?.title?.arabic || '';
		const dialectName = formatDialectName(data.storyData.dialect);
		// difficulty is a CEFR level ('a1', 'b2'); render it as ", CEFR A1".
		const level = data.storyData.difficulty
			? `, CEFR ${String(data.storyData.difficulty).toUpperCase()}`
			: '';
		const sentenceCount = storyBody?.sentences?.length || 0;

		if (!englishTitle) return { id: data.storyData.id, dialect: data.storyData.dialect };

		return {
			...shared,
			id: data.storyData.id,
			dialect: data.storyData.dialect,
			hasPaywalledSection: true,
			title: `${englishTitle} (${arabicTitle}) - ${dialectName} Story with Translation`,
			description: `Read "${englishTitle}" (${arabicTitle}), ${indefiniteArticle(
				dialectName
			)} ${dialectName} story in ${sentenceCount} sentences${level}. Arabic, transliteration and English side by side, with a full vocabulary glossary.`
		};
	}

	if (key === 'blogPost' && data.blogPost) {
		return {
			...shared,
			title: data.blogPost.title,
			description: data.blogPost.description,
			url: data.blogPost.url,
			date: data.blogPost.date
		};
	}

	if (key === 'word' && data.word) {
		return {
			...shared,
			slug: data.word.slug,
			english: data.word.english,
			arabic: data.word.arabic?.trim(),
			transliteration: data.word.transliteration || data.word.franco,
			romanised: wordRomanisation(data.word),
			exampleCount: data.word.examples?.length ?? 0,
			otherDialectNames: [
				...new Set<string>(
					(data.word.otherDialects ?? []).map(
						(other: { dialect: string }) => DIALECT_SHORT[other.dialect] ?? other.dialect
					)
				)
			],
			category: data.word.category
		};
	}

	if (key === 'phrase' && data.phrase) {
		return {
			...shared,
			slug: data.phrase.slug,
			english: data.phrase.english,
			arabic: data.phrase.arabicPlain || data.phrase.arabic,
			transliteration: data.phrase.transliteration,
			literal: data.phrase.literal,
			usage: data.phrase.usage,
			// Some entries repeat the headline phrase as their first variant.
			moreWays: (data.phrase.variants ?? []).filter(
				(variant: { arabic: string }) => variant.arabic !== data.phrase.arabic
			).length,
			replies: data.phrase.responses?.length ?? 0
		};
	}

	if (key === 'conjugation-verb' && data.verb) {
		return {
			...shared,
			arabic: data.verb.arabic,
			transliteration: data.verb.transliteration,
			english: data.verb.english,
			slug: data.verb.slug
		};
	}

	return shared;
}

/**
 * Single entry point for the root layout.
 *
 * Resolution order:
 *   1. `data.seo` returned by a route's `load` (richest, per-page).
 *   2. A key matched from the pathname.
 *   3. A safe fallback that canonicalises to the current path — never the homepage.
 */
export function resolvePageMeta(pathname: string, data?: any): PageMeta {
	const path = pathname.replace(/\/+$/, '') || '/';
	const selfUrl = `${baseUrl}${path === '/' ? '' : path}`;
	const forceNoindex = isNoindexPath(path);

	if (data?.seo?.title) {
		return {
			type: 'website',
			...data.seo,
			url: data.seo.url || selfUrl,
			image: data.seo.image || defaultImage,
			noindex: data.seo.noindex || forceNoindex
		};
	}

	const match = resolvePageKey(path);
	if (match) {
		const meta = getPageMeta(match.key, {
			...match.data,
			...deriveRouteData(match.key, data)
		});
		return {
			...meta,
			// Always self-canonicalise. Keyed URLs are correct for the canonical
			// page of a key, but /alphabet/practice must not canonicalise to
			// /alphabet/learn, so prefer the real path when they disagree.
			url: meta.url && normalise(meta.url) === path ? meta.url : selfUrl,
			noindex: meta.noindex || forceNoindex
		};
	}

	const fallback = getPageMeta('__unmapped__');
	return { ...fallback, url: selfUrl, noindex: forceNoindex };
}

function normalise(url: string): string {
	return url.replace(baseUrl, '').replace(/\/+$/, '') || '/';
}

/**
 * Structured-data counterpart to `resolvePageMeta`, resolved from the same path.
 */
export function resolveStructuredData(pathname: string, data?: any) {
	// A route can supply its own JSON-LD (the grammar articles do).
	if (data?.structuredData) return data.structuredData;
	const path = pathname.replace(/\/+$/, '') || '/';
	const match = resolvePageKey(path);
	if (!match) return generateStructuredData('__unmapped__');
	return generateStructuredData(match.key, {
		...match.data,
		...deriveRouteData(match.key, data)
	});
}

export function generateStructuredData(page: string, data?: any) {
	const baseStructuredData = {
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: 'Parallel Arabic',
		description:
			'Learn Arabic dialects through interactive lessons, stories, and vocabulary practice',
		url: baseUrl,
		applicationCategory: 'EducationalApplication',
		operatingSystem: 'Web',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'USD'
		},
		featureList: [
			'Interactive Arabic lessons',
			'Vocabulary spaced repetition',
			'Arabic stories',
			'AI conversation tutor',
			'Multiple dialects support'
		],
		browserRequirements: 'Requires JavaScript. Requires HTML5.',
		softwareVersion: '1.0'
	};

	if (page === 'lesson' && data?.title) {
		return {
			'@context': 'https://schema.org',
			'@type': 'Course',
			name: data.title,
			description: data.description || 'Arabic lesson',
			provider: {
				'@type': 'Organization',
				name: 'Parallel Arabic',
				url: baseUrl
			},
			educationalLevel: data.level || 'Beginner',
			inLanguage: 'ar'
		};
	}

	if ((page === 'story' || page === 'generated_story') && data?.title) {
		const article: Record<string, unknown> = {
			'@context': 'https://schema.org',
			'@type': 'Article',
			headline: data.title,
			description: data.description || 'Arabic story',
			author: {
				'@type': 'Organization',
				name: 'Parallel Arabic'
			},
			publisher: {
				'@type': 'Organization',
				name: 'Parallel Arabic',
				url: baseUrl
			},
			inLanguage: 'ar'
		};

		// The story text itself is free to read; audio, the quiz and progress
		// tracking are subscriber-only. Declaring that explicitly is what keeps
		// Google from reading the gated sections as cloaked content.
		if (data.hasPaywalledSection) {
			article.isAccessibleForFree = true;
			article.hasPart = [
				{
					'@type': 'WebPageElement',
					isAccessibleForFree: false,
					cssSelector: '.subscriber-only'
				}
			];
		}

		return article;
	}

	// Any page that supplies faqs gets FAQPage markup.
	if (Array.isArray(data?.faqs) && data.faqs.length) {
		return {
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: data.faqs.map((faq: { question: string; answer: string }) => ({
				'@type': 'Question',
				name: faq.question,
				acceptedAnswer: { '@type': 'Answer', text: faq.answer }
			}))
		};
	}

	// A topic page is a list of terms, so it gets the set rather than a term.
	if (page === 'vocabulary-topic' && data?.topic) {
		const topic = data.topic as {
			slug: string;
			label: string;
			words: { arabic: string; transliteration: string; english: string }[];
		};
		return {
			'@context': 'https://schema.org',
			'@type': 'DefinedTermSet',
			name: `Egyptian Arabic ${topic.label}`,
			url: `${baseUrl}/egyptian-arabic/vocabulary/${topic.slug}`,
			inLanguage: 'ar',
			hasDefinedTerm: topic.words.slice(0, 50).map((word) => ({
				'@type': 'DefinedTerm',
				name: word.arabic,
				alternateName: word.transliteration,
				description: word.english,
				inLanguage: 'ar'
			}))
		};
	}

	if (page === 'word' && data?.arabic) {
		return {
			'@context': 'https://schema.org',
			'@type': 'DefinedTerm',
			name: data.arabic,
			alternateName: data.transliteration,
			description: `"${data.english}" in ${formatDialectName(data.dialect ?? '')}.`,
			inDefinedTermSet: {
				'@type': 'DefinedTermSet',
				name: `${formatDialectName(data.dialect ?? '')} Vocabulary`,
				url: `${baseUrl}/${data.dialect}/word`
			},
			inLanguage: 'ar'
		};
	}

	if (page === 'phrase' && data?.arabic) {
		return {
			'@context': 'https://schema.org',
			'@type': 'DefinedTerm',
			name: data.arabic,
			alternateName: data.transliteration,
			description: `"${data.english}" in ${formatDialectName(data.dialect ?? '')}. ${
				data.usage ?? ''
			}`.trim(),
			inDefinedTermSet: {
				'@type': 'DefinedTermSet',
				name: `${formatDialectName(data.dialect ?? '')} Phrases`,
				url: `${baseUrl}/${data.dialect}/phrases`
			},
			inLanguage: 'ar'
		};
	}

	if (page === 'conjugation-verb' && data?.arabic) {
		return {
			'@context': 'https://schema.org',
			'@type': 'DefinedTerm',
			name: data.arabic,
			alternateName: data.transliteration,
			description: `"${data.english}" in ${formatDialectName(
				data.dialect ?? ''
			)}, with full conjugation tables.`,
			inDefinedTermSet: {
				'@type': 'DefinedTermSet',
				name: `${formatDialectName(data.dialect ?? '')} Verbs`,
				url: `${baseUrl}/${data.dialect}/conjugations`
			},
			inLanguage: 'ar'
		};
	}

	if (page === 'blogPost' && data?.title) {
		return {
			'@context': 'https://schema.org',
			'@type': 'BlogPosting',
			headline: data.title,
			description: data.description || '',
			datePublished: data.date,
			dateModified: data.date,
			author: {
				'@type': 'Person',
				name: 'Sherif Elmetwally'
			},
			publisher: {
				'@type': 'Organization',
				name: 'Parallel Arabic',
				url: baseUrl,
				logo: {
					'@type': 'ImageObject',
					url: logoImage
				}
			},
			mainEntityOfPage: data.url || `${baseUrl}/blog`,
			image: defaultImage,
			inLanguage: 'en'
		};
	}

	return baseStructuredData;
}

/**
 * Emitted once on every page alongside the page-specific graph.
 */
export function siteStructuredData() {
	return [
		{
			'@context': 'https://schema.org',
			'@type': 'Organization',
			name: 'Parallel Arabic',
			url: baseUrl,
			logo: logoImage,
			sameAs: ['https://www.instagram.com/parallel_arabic/', 'https://www.youtube.com/@parallel_arabic'],
			founder: { '@type': 'Person', name: 'Sherif Elmetwally' }
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: 'Parallel Arabic',
			url: baseUrl,
			potentialAction: {
				'@type': 'SearchAction',
				target: {
					'@type': 'EntryPoint',
					urlTemplate: `${baseUrl}/vocabulary?search={search_term_string}`
				},
				'query-input': 'required name=search_term_string'
			}
		}
	];
}

/**
 * Breadcrumb trail for a path, or null for pages shallow enough not to need one.
 *
 * `breadcrumbStructuredData` has existed since the SEO work started but nothing
 * ever called it, so no page emitted BreadcrumbList. This resolves the trail
 * from the path so the layout can emit it everywhere at once.
 */
export function resolveBreadcrumbs(pathname: string, data?: any) {
	// A route that knows its own place (the variety pages sit under a dialect) supplies the trail.
	if (Array.isArray(data?.breadcrumbTrail)) return breadcrumbStructuredData(data.breadcrumbTrail);
	const path = pathname.replace(/\/+$/, '') || '/';
	const parts = path.split('/').filter(Boolean);
	const isDialectLanding = parts.length === 1 && (DIALECTS as readonly string[]).includes(parts[0]);
	// Dialect landing pages get Home › Dialect; other top-level pages need no trail.
	if (parts.length < 2 && !isDialectLanding) return null;
	if (isNoindexPath(path)) return null;

	const trail: { name: string; path: string }[] = [{ name: 'Home', path: '/' }];

	const dialect = (DIALECTS as readonly string[]).includes(parts[0]) ? parts[0] : null;
	if (dialect) {
		trail.push({ name: formatDialectName(dialect), path: `/${dialect}` });
	} else {
		trail.push({ name: titleCase(parts[0]), path: `/${parts[0]}` });
	}

	for (let i = 1; i < parts.length; i++) {
		const segment = parts[i];
		const isLast = i === parts.length - 1;
		// The leaf is named after the thing itself where the page knows it.
		const name = isLast ? leafName(segment, data) : titleCase(segment);
		trail.push({ name, path: `/${parts.slice(0, i + 1).join('/')}` });
	}

	return breadcrumbStructuredData(trail);
}

function titleCase(segment: string): string {
	return segment
		.split('-')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

function leafName(segment: string, data?: any): string {
	return (
		data?.gameName ||
		data?.featureName ||
		data?.topic?.label ||
		data?.word?.english ||
		data?.phrase?.english ||
		data?.verb?.english ||
		titleCase(segment)
	);
}

export function breadcrumbStructuredData(trail: { name: string; path: string }[]) {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: trail.map((crumb, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			name: crumb.name,
			item: `${baseUrl}${crumb.path}`
		}))
	};
}
