/** Daily Diary: shared by the page and the corrections endpoint. */

/** Longest entry we'll check, in characters. A few short paragraphs. */
export const DIARY_MAX_CHARS = 1500;

export type DiarySentence = {
	/** What the learner wrote, as they wrote it. */
	original: string;
	/** The fixed version in the diary's dialect, Arabic script. */
	corrected: string;
	transliteration: string;
	english: string;
	/** How a native speaker would more likely say it; empty when `corrected` already is. */
	natural: string;
	/** Short reason for the changes; empty when nothing changed. */
	explanation: string;
};

export type DiaryWord = { arabic: string; transliteration: string; english: string };

export type DiaryCorrections = { sentences: DiarySentence[]; newWords: DiaryWord[] };

export type DiaryEntry = {
	dayKey: string;
	dialect: string;
	prompt: string | null;
	body: string;
	corrections: DiaryCorrections | null;
	checkCount: number;
};

export const DIARY_PROMPTS = [
	'What did you eat today?',
	'Describe your morning.',
	'What was the best part of your day?',
	'Complain about something that annoyed you today.',
	'Who did you talk to today, and what about?',
	'What are you planning for tomorrow?',
	'Describe the weather and what you wore.',
	'What did you do at work or school today?',
	'Write about a friend or family member.',
	'What did you buy recently?',
	'Describe the room you are sitting in.',
	'What made you laugh today?',
	'What are you tired of right now?',
	'Describe your favourite food and how it is made.',
	'Where would you like to travel, and why?',
	'What did you do last weekend?',
	'What is something you want to learn?',
	'Describe your street or neighbourhood.',
	'What did you watch or listen to today?',
	'Write about something you are worried about.',
	'What are three things you are grateful for?',
	'Describe a typical evening at home.',
	'What was your favourite thing as a child?',
	'What would your perfect day look like?',
	'Write a short message to someone you miss.',
	'What did you cook, or wish you had cooked?',
	'How are you feeling right now, and why?',
	'Describe someone you saw today.',
	'What is a habit you want to start?',
	'Tell the story of something small that went wrong.'
];

/** A prompt the learner picked from the list, or null for free writing. Anything else is invalid. */
export function parsePrompt(value: unknown): { ok: true; prompt: string | null } | { ok: false } {
	if (value === null) return { ok: true, prompt: null };
	return typeof value === 'string' && DIARY_PROMPTS.includes(value) ? { ok: true, prompt: value } : { ok: false };
}

/** The same prompt all day, a different one each day: picked from the "2026-12-28" day key. */
export function promptForDay(dayKey: string): string {
	const days = Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / 86_400_000);
	const i = ((Number.isFinite(days) ? days : 0) % DIARY_PROMPTS.length + DIARY_PROMPTS.length) % DIARY_PROMPTS.length;
	return DIARY_PROMPTS[i];
}

/** Arabic text compared without tashkeel, tatweel, punctuation or spacing differences. */
function bare(s: string): string {
	return s
		.replace(/[ً-ٰٟـ]/g, '')
		.replace(/[.,!?؟،؛:;"'«»()\s]/g, '');
}

/** Whether the correction differs from what the learner wrote, ignoring diacritics and punctuation. */
export function sentenceChanged(s: Pick<DiarySentence, 'original' | 'corrected'>): boolean {
	return bare(s.original) !== bare(s.corrected);
}
