import { describe, expect, it } from 'vitest';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import type { GameWord } from '$lib/games/word-pool';
import {
	MAX_RESULTS,
	STORY_CANDIDATES,
	addResult,
	buildNoteQuiz,
	cleanTitle,
	mainDialect,
	mergeNoteWords,
	noteWords,
	practiceResult,
	storyCandidates,
	toReaderStory
} from './tutor-notes-practice';
import { createStorySchema } from '$lib/utils/gemini-schemas';

function item(arabic: string, english: string, group = 'G', kind: 'vocab' | 'concept' = 'vocab', partOfSpeech = 'noun'): ExtractedItem {
	return {
		kind,
		arabic,
		arabicTashkeel: arabic,
		english,
		transliteration: english.toLowerCase(),
		wordAlignments: [],
		partOfSpeech: kind === 'vocab' ? partOfSpeech : '',
		explanation: '',
		sourceLine: arabic,
		group
	};
}

function word(i: number, audio = true): GameWord {
	return {
		id: `w${i}`,
		arabic: `كلمة${'ابتثجحخدذرزسشصضطظعغ'[i]}`,
		plain: `كلمة${'ابتثجحخدذرزسشصضطظعغ'[i]}`,
		english: `word ${i}`,
		transliteration: `kilma ${i}`,
		audioUrl: audio ? `/a/${i}` : null
	};
}

// A repeatable stand-in for Math.random.
function seeded(seed = 1) {
	let s = seed;
	return () => {
		s = (s * 16807) % 2147483647;
		return (s - 1) / 2147483646;
	};
}

describe('cleanTitle', () => {
	it('trims, collapses spaces and caps the length', () => {
		expect(cleanTitle('  Class   4 ')).toBe('Class 4');
		expect(cleanTitle('x'.repeat(200))).toHaveLength(80);
	});
	it('rejects empty and non-text', () => {
		expect(cleanTitle('   ')).toBeNull();
		expect(cleanTitle(42)).toBeNull();
	});
});

describe('noteWords', () => {
	it('keeps the selected vocab, without sentences, concepts or repeats', () => {
		const items = [
			item('بيت', 'house'),
			item('بَيت', 'house again'),
			item('أنا رايح البيت', 'I am going home', 'G', 'vocab', 'sentence'),
			item('بـ', 'with', 'Grammar', 'concept'),
			item('قلم', 'pen')
		];
		expect(noteWords(items, null).map((w) => w.english)).toEqual(['house', 'pen']);
		expect(noteWords(items, [4]).map((w) => w.english)).toEqual(['pen']);
	});
});

describe('addResult', () => {
	it('keeps only the latest results', () => {
		let p = undefined as ReturnType<typeof addResult> | undefined;
		for (let i = 0; i < MAX_RESULTS + 5; i++) p = addResult(p, practiceResult('quiz', [], i));
		expect(p!.results).toHaveLength(MAX_RESULTS);
		expect(p!.results![0].at).toBe(5);
	});
	it('scores the right answers', () => {
		const r = practiceResult('quiz', [
			{ prompt: '', expected: '', given: '', correct: true, words: [] },
			{ prompt: '', expected: '', given: '', correct: false, words: [] }
		]);
		expect([r.score, r.total]).toEqual([1, 2]);
	});
});

describe('buildNoteQuiz', () => {
	it('needs at least 4 words', () => {
		expect(buildNoteQuiz([word(0), word(1), word(2)])).toEqual([]);
	});

	it('asks about 10 different words, one right answer each', () => {
		const words = Array.from({ length: 15 }, (_, i) => word(i));
		const quiz = buildNoteQuiz(words, seeded(3));
		expect(quiz).toHaveLength(10);
		expect(new Set(quiz.map((q) => q.word.id)).size).toBe(10);
		for (const q of quiz) {
			const right = q.kind === 'meaning' ? q.word.english : q.word.arabic;
			expect(q.options[q.correctIndex].label).toBe(right);
			expect(q.options.filter((o) => o.label === right)).toHaveLength(1);
			expect(q.options).toHaveLength(4);
		}
		expect(new Set(quiz.map((q) => q.kind))).toEqual(new Set(['meaning', 'arabic', 'listen']));
	});

	it('never asks a listening question about a word without audio', () => {
		const words = Array.from({ length: 8 }, (_, i) => word(i, false));
		expect(buildNoteQuiz(words, seeded(7)).some((q) => q.kind === 'listen')).toBe(false);
	});

	it('never offers a wrong option with the same meaning as the answer', () => {
		const words = [word(0), { ...word(1), english: 'word 0' }, word(2), word(3), word(4)];
		for (let seed = 1; seed < 20; seed++) {
			for (const q of buildNoteQuiz(words, seeded(seed))) {
				if (q.word.id !== 'w0' && q.word.id !== 'w1') continue;
				const twin = words.find((w) => w.id === (q.word.id === 'w0' ? 'w1' : 'w0'))!;
				const labels = q.options.map((o) => o.label);
				if (q.kind === 'meaning') expect(labels.filter((l) => l === 'word 0')).toHaveLength(1);
				else expect(labels).not.toContain(twin.arabic);
			}
		}
	});
});

describe('storyCandidates', () => {
	it('offers the biggest topic first and caps the list', () => {
		const words = [
			item('أ1', 'a1', 'Small'),
			...Array.from({ length: 20 }, (_, i) => item(`ب${i}`, `b${i}`, 'Big'))
		];
		const picked = storyCandidates(words);
		expect(picked).toHaveLength(STORY_CANDIDATES);
		expect(picked.every((w) => w.group === 'Big')).toBe(true);
	});

	it('puts missed words first within a topic', () => {
		const words = [item('ب', 'b'), item('ت', 't'), item('ث', 'th')];
		expect(storyCandidates(words, new Set(['ث']))[0].arabic).toBe('ث');
	});
});

describe('mergeNoteWords', () => {
	const note = (dialect: string, items: ExtractedItem[]) => ({ dialect, selection: null, extraction: { items } });

	it('joins one dialect’s notes, each word once', () => {
		const notes = [
			note('levantine', [item('بيت', 'house'), item('قلم', 'pen')]),
			note('levantine', [item('بيت', 'house'), item('باب', 'door')]),
			note('egyptian-arabic', [item('عربية', 'car')])
		];
		expect(mergeNoteWords(notes, 'levantine').map((w) => w.english)).toEqual(['house', 'pen', 'door']);
		expect(mainDialect(notes)).toBe('levantine');
	});

	it('has no main dialect without notes', () => {
		expect(mainDialect([])).toBeNull();
	});
});

describe('toReaderStory', () => {
	it('gives the story reader a story it accepts', () => {
		const sentence = (arabic: string, english: string) => ({
			arabic,
			arabicTashkeel: arabic,
			english,
			transliteration: english,
			wordAlignments: [{ arabic, english, transliteration: english }]
		});
		const reader = toReaderStory(
			{
				title: 'At the pharmacy',
				titleArabic: 'في الصيدلية',
				sentences: [sentence('أنا عيان', 'I am sick'), sentence('راح الصيدلية', 'He went to the pharmacy')],
				questions: [{ question: 'Where did he go?', options: ['Home', 'The pharmacy'], correctIndex: 1 }],
				wordsUsed: ['عيان']
			},
			'Class 4',
			[item('عيان', 'sick'), item('زرافة', 'giraffe')]
		);
		expect(createStorySchema(false).zodSchema.safeParse(reader).success).toBe(true);
		expect(reader.quiz.questions[0].correctAnswerId).toBe('opt2');
		expect(reader.keyVocab.map((w) => w.english)).toEqual(['sick']);
		expect(reader.title).toEqual({ arabic: 'في الصيدلية', english: 'At the pharmacy' });
	});
});
