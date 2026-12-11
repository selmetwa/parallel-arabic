/**
 * Speaking-track lesson assembler.
 *
 * Takes a stored v2 lesson (its vocab and practice sentences) and a hand-written
 * speaking source (conversations, exchanges, role-play) and builds a lesson
 * that is all listening and speaking:
 *
 *   vocab chunk → listen + repeat each new word → respond / listen drills
 *   → any conversation whose words are now all introduced → next chunk …
 *   → review until every word has come back enough → role-play with goals.
 *
 * Same rules as assemble-lesson-v2.ts: vocab is introduced in chunks of
 * CHUNK_SIZE, and nothing (drill, distractor, conversation) uses a word before
 * its own vocab-intro. No typing, reorder or reading steps. Pure and
 * deterministic.
 */
import type {
	GeneratedLessonV2,
	LessonStepV2,
	SentenceItem,
	SpeakingSource,
	VocabItem
} from '$lib/schemas/lesson-v2-schema';
import { CHUNK_SIZE, toSentence } from './assemble-lesson-v2';

/** Each word should come back at least this often (intro included). */
export const SPEAKING_MIN_RECURRENCE = 5;
const MAX_REVIEW_STEPS = 40;

type Harvested = SentenceItem & { targetWords: string[] };
type Step = LessonStepV2;

/** Practice sentences from a stored v2 lesson, tagged with the vocab they drill. */
export function harvestSentences(lesson: GeneratedLessonV2): Harvested[] {
	const glosses = new Set(lesson.vocab.map((v) => v.english));
	const seen = new Set<string>();
	const out: Harvested[] = [];
	for (const step of lesson.steps) {
		if (!('sentence' in step) || !('targetWords' in step)) continue;
		const words = step.targetWords.filter((w) => glosses.has(w));
		if (!words.length || seen.has(step.sentence.arabic) || glosses.has(step.sentence.english)) continue;
		seen.add(step.sentence.arabic);
		out.push({ ...toSentence(step.sentence), targetWords: words });
	}
	return out;
}

export function assembleSpeakingLesson(lesson: GeneratedLessonV2, source: SpeakingSource): GeneratedLessonV2 {
	const vocab = lesson.vocab;
	const pool = harvestSentences(lesson);
	const steps: Step[] = [];

	const counts = new Map<string, number>(vocab.map((v) => [v.english, 0]));
	const bump = (words: string[]) => words.forEach((w) => counts.has(w) && counts.set(w, counts.get(w)! + 1));

	const introduced: VocabItem[] = [];
	const introducedSet = new Set<string>();
	const ready = (words: string[]) => words.every((w) => !counts.has(w) || introducedSet.has(w));

	const poolUsage = new Array<number>(pool.length).fill(0);
	const usedExchanges = new Set<number>();
	const placedConversations = new Set<number>();
	let offset = 0;

	/** Hear a word, pick its meaning; distractors are other introduced words. */
	function listenWord(v: VocabItem): Step | null {
		const others = introduced.filter((o) => o.english !== v.english);
		if (others.length < 2) return null;
		const picks = [0, 1, 2].map((k) => others[(offset + k) % others.length]).filter((o, i, a) => a.indexOf(o) === i);
		const opts = [v, ...picks];
		const pos = offset++ % opts.length;
		[opts[0], opts[pos]] = [opts[pos], opts[0]];
		bump([v.english]);
		return {
			type: 'translate',
			audioOnly: true,
			sentence: toSentence(v),
			options: opts.map((o) => ({ ...toSentence(o), isCorrect: o.english === v.english })),
			correctIndex: pos,
			targetWords: [v.english]
		};
	}

	/** Least-used ready pool sentence drilling `word`. */
	function poolFor(word: string): number | null {
		let pick: number | null = null;
		pool.forEach((p, i) => {
			if (!p.targetWords.includes(word) || !ready(p.targetWords)) return;
			if (pick === null || poolUsage[i] < poolUsage[pick]) pick = i;
		});
		return pick;
	}

	/** Hear a sentence, pick its meaning; distractors are other ready sentences. */
	function listenSentence(word: string): Step | null {
		const idx = poolFor(word);
		if (idx === null) return null;
		const others = pool.filter((p, i) => i !== idx && ready(p.targetWords) && p.english !== pool[idx].english);
		if (others.length < 3) return null;
		const correct = pool[idx];
		const opts: SentenceItem[] = [correct];
		for (let k = 0; opts.length < 4 && k < others.length; k++) {
			const cand = others[(offset + k * 3) % others.length];
			if (!opts.some((o) => o.english === cand.english)) opts.push(cand);
		}
		const pos = offset++ % opts.length;
		[opts[0], opts[pos]] = [opts[pos], opts[0]];
		poolUsage[idx]++;
		bump(correct.targetWords);
		return {
			type: 'translate',
			audioOnly: true,
			sentence: toSentence(correct),
			options: opts.map((o) => ({ ...toSentence(o), isCorrect: o.english === correct.english })),
			correctIndex: pos,
			targetWords: correct.targetWords
		};
	}

	/** Say a sentence with `word` in it (or the word itself when none is ready). */
	function repeat(v: VocabItem): Step {
		const idx = poolFor(v.english);
		if (idx === null) {
			bump([v.english]);
			return { type: 'speaking', sentence: toSentence(v), targetWords: [v.english] };
		}
		poolUsage[idx]++;
		bump(pool[idx].targetWords);
		return { type: 'speaking', sentence: toSentence(pool[idx]), targetWords: pool[idx].targetWords };
	}

	function respond(limit: number): Step[] {
		const out: Step[] = [];
		source.exchanges.forEach((e, i) => {
			if (out.length >= limit || usedExchanges.has(i) || !ready(e.targetWords)) return;
			usedExchanges.add(i);
			bump(e.targetWords);
			out.push({
				type: 'respond',
				prompt: e.prompt,
				reply: e.reply,
				alternates: e.alternates,
				keyWords: e.keyWords,
				targetWords: e.targetWords
			});
		});
		return out;
	}

	function conversations(): Step[] {
		const out: Step[] = [];
		source.conversations.forEach((c, i) => {
			if (placedConversations.has(i) || !ready(c.targetWords)) return;
			placedConversations.add(i);
			bump(c.targetWords);
			out.push({
				type: 'conversation',
				title: c.title,
				roles: source.roles,
				learnerRole: source.learnerRole,
				lines: c.lines,
				comprehension: c.comprehension,
				targetWords: c.targetWords
			});
		});
		return out;
	}

	const push = (s: Step | null) => s && steps.push(s);

	// --- Intro -------------------------------------------------------------
	steps.push({
		type: 'content',
		title: lesson.title,
		text:
			`In this lesson you will talk your way through: ${source.roleplay.situation} ` +
			'Learn a few words, hear them, say them, then use them in short conversations. ' +
			'Stuck on a word? Tap Hint.',
		examples: []
	});

	// --- Chunks with conversations in between --------------------------------
	for (let i = 0; i < vocab.length; i += CHUNK_SIZE) {
		const chunk = vocab.slice(i, i + CHUNK_SIZE);
		steps.push({ type: 'vocab-intro', items: chunk });
		chunk.forEach((v) => {
			introduced.push(v);
			introducedSet.add(v.english);
			bump([v.english]);
		});
		chunk.forEach((v) => {
			push(listenWord(v));
			push(repeat(v));
		});
		steps.push(...respond(2));
		push(listenSentence(chunk[chunk.length - 1].english));
		steps.push(...conversations());
	}

	// --- Review until every word has come back enough ------------------------
	steps.push(...respond(Infinity));
	const lowest = () => vocab.reduce((a, b) => ((counts.get(b.english)! < counts.get(a.english)!) ? b : a));
	for (let k = 0; k < MAX_REVIEW_STEPS; k++) {
		const v = lowest();
		if (counts.get(v.english)! >= SPEAKING_MIN_RECURRENCE) break;
		const before = counts.get(v.english)!;
		push(k % 2 === 0 ? (listenSentence(v.english) ?? listenWord(v)) : repeat(v));
		if (counts.get(v.english)! === before) push(repeat(v));
	}
	steps.push(...conversations());

	// --- Role-play -----------------------------------------------------------
	const rp = source.roleplay;
	steps.push({
		type: 'tutor-conversation',
		situation: rp.situation,
		studentRole: rp.studentRole,
		otherRole: rp.otherRole,
		goalEnglish: rp.goalEnglish,
		targetWords: rp.targetWords,
		missions: rp.missions
	});

	return {
		schemaVersion: 2,
		topicId: lesson.topicId,
		title: lesson.title,
		dialect: lesson.dialect,
		level: lesson.level,
		objectives: lesson.objectives,
		vocab,
		steps,
		track: 'speaking'
	};
}
