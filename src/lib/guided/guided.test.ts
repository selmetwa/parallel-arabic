import { describe, expect, it } from 'vitest';
import { parseCommand } from './commands';
import { Endpointer } from './endpointer';
import { GuidedRunner, HearingError, lessonPhrases, matchesEnglish, MAX_ROLEPLAY_TURNS, type CommonLines, type GuidedIO, type GuidedView } from './runner';
import { guidedScriptSchema, type Ask, type GuidedStep, type Seg } from './types';
import greetings from '$lib/data/guided/egyptian-arabic/eg-a1-u02.json';

const seg = (clip: string, lang: 'en' | 'ar' = 'en'): Seg => ({ clip, text: clip, lang });
const common = new Proxy({}, { get: (_, name: string) => [seg(name)] }) as CommonLines;

const phrase = { arabic: 'صباح الخير', arabicTashkeel: '', transliteration: 'sabah il-kheer', english: 'good morning' };
const ask = (over: Partial<Ask> = {}): Ask => ({
	kind: 'arabic',
	phrase,
	accept: ['صباح الخير'],
	recall: false,
	normal: seg('normal', 'ar'),
	slow: seg('slow', 'ar'),
	meaning: seg('meaning'),
	words: [seg('word0', 'ar'), seg('word1', 'ar')],
	help: [seg('help')],
	...over
});
const step = (...asks: Ask[]): GuidedStep => ({
	type: 'guided',
	title: 't',
	beats: asks.map((a) => ({ say: [seg('prompt')], ask: a }))
});

/** `answers`: what the learner says each turn; null = silence, '' = unclear, an Error = can't check. */
function setup(answers: (string | null | Error)[], replies: { arabic: string; arabicTashkeel?: string; missionsDone: number[] }[] = [], phrases: string[] = []) {
	const log: string[] = [];
	const queue = [...answers];
	let next: string | Error = '';
	const io: GuidedIO = {
		play: async (s) => void log.push(s.clip),
		speak: async (a) => void log.push(`mona:${a}`),
		listen: async () => {
			if (!queue.length) throw new Error('listened too many times');
			const a = queue.shift()!;
			if (a === null) return null;
			next = a;
			return new Blob();
		},
		transcribe: async () => {
			if (next instanceof Error) throw next;
			return next;
		},
		converse: async () => ({ english: '', transliteration: '', ...(replies.shift() ?? { arabic: '?', missionsDone: [] }) }),
		waitForTap: async () => void log.push('TAP')
	};
	const views: Partial<GuidedView>[] = [];
	const runner = new GuidedRunner(io, common, 'egyptian-arabic', { onView: (patch) => void views.push(patch) }, phrases);
	return { runner, log, views, left: queue, signal: new AbortController().signal };
}

describe('guided asks', () => {
	it('never says the word before the learner has read it', async () => {
		const { runner, log, signal } = setup([null, 'صباح الخير']);
		await runner.run(step(ask({ read: true })), 0, signal);
		expect(log).toEqual(['prompt', 'nudge', 'great']);
	});

	it('goes back over missed words in a review section without a role-play', async () => {
		const { runner, log, left, signal } = setup(['لا', 'لا', 'لا', 'صباح الخير']);
		await runner.run(step(ask({ read: true })), 0, signal);
		await runner.run({ ...step(), review: true }, 0, signal);
		expect(log.slice(-4)).toEqual(['reviewWords', 'normal', 'great', 'reviewDone']);
		expect(left).toHaveLength(0);
	});

	it('passes a clock time that speech-to-text wrote in digits, but not another time', async () => {
		const time = ask({ accept: ['تمانية وربع', '8:15'] });
		const right = setup(['8:15.']);
		await right.runner.run(step(time), 0, right.signal);
		expect(right.log.at(-1)).toBe('great');
		const wrong = setup(['8:30', '8:15']);
		await wrong.runner.run(step(time), 0, wrong.signal);
		expect(wrong.log).toContain('again');
	});

	it('forgives one letter in a three-letter word, unless it makes another phrase of the lesson', async () => {
		const month = ask({ accept: ['شهر'] });
		const forgiven = setup(['شهد']);
		await forgiven.runner.run(step(month), 0, forgiven.signal);
		expect(forgiven.log).toEqual(['prompt', 'praise']);
		const mixedUp = setup(['شهد', 'شهر'], [], ['شهر', 'شهد']);
		await mixedUp.runner.run(step(month), 0, mixedUp.signal);
		expect(mixedUp.log).toContain('again');
	});

	it('stays strict with two-letter words and longer ones', async () => {
		for (const [target, heard] of [['ده', 'دي'], ['بيت كبير', 'بيت']]) {
			const { runner, log, signal } = setup([heard, target]);
			await runner.run(step(ask({ accept: [target] })), 0, signal);
			expect(log).toContain('again');
		}
	});

	it('lists the Arabic phrases the learner says, once each', () => {
		expect(lessonPhrases([step(ask(), ask(), ask({ kind: 'english' }))])).toEqual(['صباح الخير']);
	});

	it('praises a right answer and moves on', async () => {
		const { runner, log, signal } = setup(['صباح الخير']);
		await runner.run(step(ask()), 0, signal);
		expect(log).toEqual(['prompt', 'great']);
	});

	it('names the one word that was missing, then models the phrase', async () => {
		const { runner, log, signal } = setup(['صباح', 'صباح الخير']);
		await runner.run(step(ask()), 0, signal);
		expect(log).toEqual(['prompt', 'missedWord', 'word1', 'help', 'slow', 'again', 'praise']);
	});

	it('moves on after three misses and brings the phrase back before the role-play', async () => {
		const { runner, log, signal } = setup(['لا', 'لا', 'لا', 'صباح الخير']);
		await runner.run(step(ask()), 0, signal);
		expect(log.slice(-1)).toEqual(['moveOn']);
		log.length = 0;
		const roleplay = { situation: '', studentRole: '', otherRole: '', partner: 'Mona', partnerGender: 'f' as const, goalEnglish: '', missions: [{ text: '', phrase, hint: seg('hint') }] };
		const rp = setup([], [{ arabic: 'أهلا', missionsDone: [0] }]);
		// Same runner, so its list of misses carries over; the reply comes from the default stub.
		void rp;
		await expect(runner.run({ type: 'guided', title: '', beats: [], roleplay }, 0, signal)).rejects.toThrow('too many times');
		expect(log.slice(0, 4)).toEqual(['review', 'normal', 'great', 'reviewDone']);
	});

	it('nudges once on silence, then waits for a tap', async () => {
		const { runner, log, signal } = setup([null, null, 'صباح الخير']);
		await runner.run(step(ask()), 0, signal);
		expect(log).toEqual(['prompt', 'nudge', 'normal', 'TAP', 'great']);
	});

	it('does not give away a recalled phrase when nudging', async () => {
		const { runner, log, signal } = setup([null, 'صباح الخير']);
		await runner.run(step(ask({ recall: true })), 0, signal);
		expect(log).toEqual(['prompt', 'nudge', 'great']);
	});

	it('does not count a connection problem as a wrong answer', async () => {
		const { runner, log, signal } = setup([new HearingError('x'), new HearingError('x'), 'صباح الخير']);
		await runner.run(step(ask()), 0, signal);
		expect(log).toEqual(['prompt', 'trouble', 'TAP', 'great']);
	});

	it('follows voice commands', async () => {
		const { runner, log, signal } = setup(['Repeat.', 'Slower, please.', 'What does that mean?', 'Skip this one.', 'صباح الخير']);
		await runner.run(step(ask(), ask()), 0, signal);
		expect(log).toEqual(['prompt', 'prompt', 'slow', 'meaning', 'normal', 'prompt', 'great']);
	});

	it('checks English answers and gives the meaning after two misses', async () => {
		const { runner, log, signal } = setup(['She is fine.', 'tired', 'busy']);
		const english = ask({ kind: 'english', accept: ['fine'] });
		await runner.run(step(english, english), 0, signal);
		expect(log).toEqual(['prompt', 'praise', 'prompt', 'notQuite', 'slow', 'again', 'meaning']);
	});

	it('stops when aborted and remembers the beat', async () => {
		const c = new AbortController();
		const { runner } = setup(['صباح الخير']);
		const io = (runner as unknown as { io: GuidedIO }).io;
		const listen = io.listen;
		let n = 0;
		io.listen = (s) => (n++ ? Promise.reject(new DOMException('', 'AbortError')) : listen(s));
		await expect(runner.run(step(ask(), ask()), 0, c.signal)).rejects.toThrow();
		expect(runner.beatIndex).toBe(1);
	});
});

describe('guided role-play', () => {
	const roleplay = {
		situation: '', studentRole: '', otherRole: '', partner: 'Mona', partnerGender: 'f' as const, goalEnglish: '',
		missions: [{ text: 'a', phrase, hint: seg('hint0', 'ar') }, { text: 'b', phrase, hint: seg('hint1', 'ar') }]
	};
	const scene: GuidedStep = { type: 'guided', title: '', beats: [], roleplay };

	it('ends when every goal is done, and hints at the first open one', async () => {
		const { runner, log, signal } = setup(
			['أنا اسمي سام', 'help', 'منين'],
			[{ arabic: '1', missionsDone: [] }, { arabic: '2', missionsDone: [0] }, { arabic: '3', missionsDone: [0, 1] }]
		);
		await runner.run(scene, 0, signal);
		expect(log).toEqual(['mona:1', 'mona:2', 'youCouldSay', 'hint1', 'mona:3', 'roleplayDone']);
	});

	it('keeps every line that was said, and voices the reply with its vowels', async () => {
		const { runner, log, views, signal } = setup(
			['أنا اسمي سام'],
			[{ arabic: 'اهلا', arabicTashkeel: 'أَهْلا', missionsDone: [] }, { arabic: 'تمام', missionsDone: [0, 1] }]
		);
		await runner.run(scene, 0, signal);
		expect(log).toContain('mona:أَهْلا');
		expect(views.filter((v) => v.lines).at(-1)?.lines?.map((l) => [l.role, l.arabic])).toEqual([
			['assistant', 'اهلا'], ['user', 'أنا اسمي سام'], ['assistant', 'تمام']
		]);
	});

	it('ends after the turn limit even when no goal is done', async () => {
		const { runner, log, left, signal } = setup(Array(MAX_ROLEPLAY_TURNS).fill('اه'));
		await runner.run(scene, 0, signal);
		expect(left).toEqual([]);
		expect(log.at(-1)).toBe('roleplayDone');
	});
});

describe('parseCommand', () => {
	it.each([
		['Repeat.', 'repeat'], ['Can you repeat that?', 'repeat'], ['slower', 'slower'], ['Slower, please.', 'slower'],
		['Skip this one.', 'skip'], ['next', 'skip'], ['What does that mean?', 'meaning'], ["I don't know.", 'help'], ['help', 'help']
	])('%s → %s', (said, command) => expect(parseCommand(said)).toBe(command));

	it.each(['صباح الخير', 'أنا اسمي جون', "She's fine", 'I would skip lunch', ''])('%s is not a command', (said) =>
		expect(parseCommand(said)).toBeNull()
	);
});

describe('matchesEnglish', () => {
	it('matches whole words only', () => {
		expect(matchesEnglish(['fine'], "She's fine, thank God.")).toBe(true);
		expect(matchesEnglish(['ok'], 'She broke it')).toBe(false);
		expect(matchesEnglish(['good evening'], 'Good evening!')).toBe(true);
	});
});

describe('Endpointer', () => {
	const feed = (e: Endpointer, rms: number, from: number, ms: number) => {
		let state = e.state;
		let t = from;
		for (; t < from + ms; t += 40) state = e.push(rms, t);
		return { state, t };
	};

	it('ends a second after speech stops, not on a short pause', () => {
		const e = new Endpointer();
		let r = feed(e, 0.003, 0, 1000);
		r = feed(e, 0.1, r.t, 600);
		expect(r.state).toBe('speaking');
		r = feed(e, 0.003, r.t, 500);
		expect(r.state).toBe('speaking');
		r = feed(e, 0.1, r.t, 400);
		expect(feed(e, 0.003, r.t, 1200).state).toBe('done');
	});

	it('reports silence, and ignores a click', () => {
		const e = new Endpointer();
		let r = feed(e, 0.003, 0, 1000);
		r = feed(e, 0.3, r.t, 80);
		expect(feed(e, 0.003, r.t, 7000).state).toBe('silent');
	});

	it('hears speech over steady background noise, and its end', () => {
		const e = new Endpointer();
		let r = feed(e, 0.011, 0, 2000);
		expect(r.state).toBe('waiting');
		r = feed(e, 0.12, r.t, 800);
		expect(feed(e, 0.011, r.t, 1200).state).toBe('done');
	});

	it('never listens forever', () => {
		const e = new Endpointer();
		expect(feed(e, 0.2, 0, 11000).state).toBe('done');
	});
});

describe('built lessons', () => {
	// The mp3s aren't in git; `npm run upload:guided` checks that every clip is recorded.
	it('match the schema', () => {
		expect(() => guidedScriptSchema.parse(greetings)).not.toThrow();
	});

	it('every phrase passes its own check, and none is mistaken for a command', async () => {
		const { scoreBest } = await import('$lib/utils/word-score');
		for (const b of guidedScriptSchema.parse(greetings).steps.flatMap((s) => s.beats)) {
			if (b.ask?.kind !== 'arabic') continue;
			expect(scoreBest(b.ask.accept, b.ask.phrase.arabic, 'egyptian-arabic').score).toBe(100);
			expect(parseCommand(b.ask.phrase.arabic)).toBeNull();
		}
	});
});
