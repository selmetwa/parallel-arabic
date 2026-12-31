/**
 * The alphabet as six short lessons played in LessonPlayerV2: meet each letter,
 * hear it and spot its shapes, then the lesson's words in the learner's dialect
 * (read, write, say), and a last round of every letter.
 */
import { letters } from '$lib/constants/alphabet';
import { egyptianLetters } from '$lib/constants/egyptian-alphabet';
import type { Dialect } from '$lib/types/index';
import type { GeneratedLessonV2, LessonLetter, LessonStepV2, VocabItem } from '$lib/schemas/lesson-v2-schema';
import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';
import { DIALECT_SOUNDS, LETTER_INFO, LETTER_WORDS, type LetterKey } from './letters';

export const ALPHABET_LESSONS: { id: string; keys: LetterKey[] }[] = [
	{ id: 'alphabet-1', keys: ['alif', 'ba', 'ta', 'tha'] },
	{ id: 'alphabet-2', keys: ['jeem', 'haa', 'khaa', 'dal', 'dhal'] },
	{ id: 'alphabet-3', keys: ['ra', 'zay', 'seen', 'sheen', 'saad'] },
	{ id: 'alphabet-4', keys: ['dhaad', 'taa', 'dhaa', 'ayn', 'ghayn'] },
	{ id: 'alphabet-5', keys: ['fa', 'qaf', 'kaf', 'lam', 'meem'] },
	{ id: 'alphabet-6', keys: ['noon', 'ha', 'waw', 'yaa'] }
];

const shapes = new Map(letters.map((l) => [l.key, l]));
const names = new Map(egyptianLetters.map((l) => [l.key, l.letterName]));

export const glyphOf = (key: LetterKey) => shapes.get(key)!.isolated;
export const nameOf = (key: LetterKey) => names.get(key) ?? key;

/** "Alif to Tha" */
export const alphabetLessonTitle = (keys: LetterKey[]) => `${nameOf(keys[0])} to ${nameOf(keys[keys.length - 1])}`;

function word(key: LetterKey, dialect: Dialect): VocabItem {
	const [tashkeel, transliteration, english] = LETTER_WORDS[key][dialect].split('|').map((s) => s.trim());
	const arabic = stripArabicDiacritics(tashkeel);
	return {
		arabic,
		arabicTashkeel: tashkeel,
		english,
		transliteration,
		wordAlignments: [{ arabic, english, transliteration }],
		partOfSpeech: 'word'
	};
}

export function lessonLetter(key: LetterKey, dialect: Dialect): LessonLetter {
	const s = shapes.get(key)!;
	const { sound, note } = LETTER_INFO[key];
	const forms = [
		{ label: 'Start', glyph: s.start },
		{ label: 'Middle', glyph: s.middle },
		{ label: 'End', glyph: s.end }
	].filter((f): f is { label: string; glyph: string } => Boolean(f.glyph));
	const { partOfSpeech: _, ...example } = word(key, dialect);
	return {
		key,
		name: nameOf(key),
		glyph: s.isolated,
		forms,
		sound,
		dialectSound: DIALECT_SOUNDS[dialect]?.[key],
		note,
		example
	};
}

/** A small seeded shuffle, so a lesson's steps are the same every time it is opened (resume). */
function shuffler(seed: number) {
	let x = seed;
	const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
	return <T>(items: T[]): T[] => {
		const a = [...items];
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(rand() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	};
}

export function buildAlphabetLesson(index: number, dialect: Dialect): GeneratedLessonV2 {
	const { id, keys } = ALPHABET_LESSONS[index];
	const earlier = ALPHABET_LESSONS.slice(0, index).flatMap((l) => l.keys);
	const shuffle = shuffler(index + 1);

	// The right letter among the lesson's own letters (they look alike), topped up from earlier lessons.
	function quiz(key: LetterKey, mode: 'listen' | 'shape'): LessonStepV2 {
		const others = [...shuffle(keys.filter((k) => k !== key)), ...shuffle(earlier)].slice(0, 3);
		const options = shuffle([key, ...others]);
		const s = shapes.get(key)!;
		return {
			type: 'letter-quiz',
			mode,
			key,
			shown: mode === 'shape' ? (s.middle ?? s.end ?? s.isolated) : '',
			options: options.map((k) => ({ key: k, glyph: glyphOf(k) })),
			correctIndex: options.indexOf(key)
		};
	}

	const steps: LessonStepV2[] = [];
	if (index === 0) {
		steps.push({
			type: 'content',
			title: 'How Arabic is written',
			text:
				'Arabic is read from right to left. Most letters join the letter after them, so each letter has a few shapes: on its own, at the start of a word, in the middle, and at the end. Short vowels are small marks above or below the letters; the long vowels are letters of their own: ا و ي.'
		});
	}
	keys.forEach((key, i) => {
		steps.push({ type: 'letter-intro', letter: lessonLetter(key, dialect) });
		if (i > 0) steps.push(quiz(key, 'listen'), quiz(keys[i - 1], 'shape'));
	});

	const vocab = keys.map((k) => word(k, dialect));
	steps.push({ type: 'vocab-intro', items: vocab });

	// Which word starts with…? Every word starts with its own letter, so the others are wrong.
	for (const k of shuffle(keys).slice(0, 2)) {
		const options = shuffle(vocab).slice(0, 4);
		const correct = vocab[keys.indexOf(k)];
		if (!options.includes(correct)) options[0] = correct;
		const shuffled = shuffle(options);
		steps.push({
			type: 'multiple-choice',
			prompt: `Which word starts with ${glyphOf(k)}?`,
			options: shuffled.map((v) => {
				const { partOfSpeech: _, ...o } = v;
				return { ...o, isCorrect: v === correct };
			}),
			correctIndex: shuffled.indexOf(correct),
			targetWords: [correct.english]
		});
	}

	// Write the two shortest words, then say two.
	const byLength = [...vocab].sort((a, b) => a.arabic.length - b.arabic.length);
	for (const v of byLength.slice(0, 2)) {
		const { partOfSpeech: _, ...sentence } = v;
		steps.push({ type: 'typing', sentence, targetWords: [v.english] });
	}
	for (const v of shuffle(vocab).slice(0, 2)) {
		const { partOfSpeech: _, ...sentence } = v;
		steps.push({ type: 'speaking', sentence, targetWords: [v.english] });
	}

	for (const k of shuffle(keys)) steps.push(quiz(k, 'listen'));

	return {
		schemaVersion: 2,
		topicId: id,
		title: alphabetLessonTitle(keys),
		dialect,
		level: 'Alphabet',
		objectives: keys.map((k) => `Read and write ${glyphOf(k)}`),
		vocab,
		steps,
		writing: true
	};
}
