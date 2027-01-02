/**
 * Plays a guided lesson: says each beat, listens, decides what to say back.
 * Everything that touches the browser or network comes in through `GuidedIO`,
 * so the teaching logic can be tested on its own.
 *
 * Stopping (pause, skip, close) is an AbortSignal: every IO call rejects when it
 * fires, which unwinds the run. The caller starts again from `beatIndex`.
 */
import { foldForMatch } from '$lib/utils/spoken-match';
import { scoreBest, scoreWords, WORD_PASS_SCORE } from '$lib/utils/word-score';
import { parseCommand, type Command } from './commands';
import type { Ask, Beat, GuidedStep, Phrase, Roleplay, Seg } from './types';

export interface TutorReply {
	arabic: string;
	/** With its vowels marked: what the voice reads. */
	arabicTashkeel?: string;
	english: string;
	transliteration: string;
	missionsDone: number[];
}
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

/** One line of the role-play so far, as the learner sees it. What they said themselves has only `arabic`. */
export type ChatLine = { role: 'user' | 'assistant'; arabic: string; arabicTashkeel?: string; transliteration?: string; english?: string };

/** What the scene partner is told before their first line. */
export function roleplayOpener(rp: Roleplay, dialect: string): string {
	return (
		`Let's do a short roleplay for practice. Situation: ${rp.situation} ` +
		`You play ${rp.otherRole}; I play ${rp.studentRole}. My goal: ${rp.goalEnglish} ` +
		`${dialect === 'fusha' ? 'Speak simple Modern Standard Arabic the way people say it out loud, never a dialect.' : 'Speak only the way people really talk, never Modern Standard Arabic.'} Keep every reply to one short sentence. ` +
		`Gently steer me toward saying: ${rp.missions.map((m) => `${m.phrase.arabic} (${m.phrase.english})`).join(', ')}. ` +
		`Begin now with one short, natural opening line.`
	);
}

/** A message worth showing the learner (limit reached, no connection). */
export class HearingError extends Error {}

export interface GuidedIO {
	play(seg: Seg, signal: AbortSignal): Promise<void>;
	/** Speak live Arabic as the scene partner. */
	speak(arabic: string, signal: AbortSignal): Promise<void>;
	/** Signal the learner's turn, record it, and return the recording, or null when they said nothing. */
	listen(signal: AbortSignal): Promise<Blob | null>;
	/** What was said; '' when it was unclear. Throws HearingError when it can't be checked. */
	transcribe(audio: Blob, lang: 'ar' | 'en', signal: AbortSignal): Promise<string>;
	converse(roleplay: Roleplay, history: ChatTurn[], signal: AbortSignal): Promise<TutorReply>;
	/** Resolves when the learner taps to go on. */
	waitForTap(signal: AbortSignal): Promise<void>;
}

/** What the screen shows. */
export interface GuidedView {
	phase: 'speaking' | 'listening' | 'thinking' | 'waiting';
	caption: string;
	captionLang: 'en' | 'ar';
	who: string;
	phrase: Phrase | null;
	/** The part of the phrase the learner has to come up with. */
	hidden: 'arabic' | 'english' | 'all but arabic' | null;
	note: { letter: string; text: string } | null;
	letter: Beat['letter'] | null;
	heard: string;
	error: string;
	missionsDone: number[];
	/** The role-play so far, oldest first. */
	lines: ChatLine[];
}

export const EMPTY_VIEW: GuidedView = {
	phase: 'speaking',
	caption: '',
	captionLang: 'en',
	who: '',
	phrase: null,
	hidden: null,
	note: null,
	letter: null,
	heard: '',
	error: '',
	missionsDone: [],
	lines: []
};

export type CommonLine =
	| 'praise'
	| 'great'
	| 'notQuite'
	| 'missedWord'
	| 'again'
	| 'slowly'
	| 'moveOn'
	| 'nudge'
	| 'unclear'
	| 'trouble'
	| 'review'
	| 'reviewWords'
	| 'reviewDone'
	| 'youCouldSay'
	| 'onScreen'
	| 'roleplayDone';
export type CommonLines = Record<CommonLine, Seg[]>;

export interface GuidedEvents {
	onView(patch: Partial<GuidedView>): void;
	onAttempt?(a: { phrase: string; kind: Ask['kind']; score: number; passed: boolean; attempt: number }): void;
	onCommand?(command: Command): void;
}

const MAX_TRIES = 3;
const MAX_REVIEW = 4;
export const MAX_ROLEPLAY_TURNS = 8;

const words = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);

/** The reply contains one of the accepted English answers as whole words. */
export function matchesEnglish(accept: string[], heard: string): boolean {
	const said = ` ${words(heard).join(' ')} `;
	return accept.some((a) => said.includes(` ${words(a).join(' ')} `));
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/**
 * Speech-to-text writes some right answers as "8:15" or "inshallah", which
 * can't be scored word by word, so scripts list those forms to match exactly.
 */
export function matchesExactly(accept: string[], heard: string): boolean {
	return accept.some((a) => plain(a) === plain(heard));
}

/** Everything the learner is asked to say in Arabic in this lesson. */
export function lessonPhrases(steps: GuidedStep[]): string[] {
	const asks = steps.flatMap((s) => s.beats).flatMap((b) => (b.ask?.kind === 'arabic' ? [b.ask] : []));
	return [...new Set(asks.map((a) => a.phrase.arabic))];
}

const SHORT_LETTERS = 3;
const SHORT_PASS_SCORE = 60;

/**
 * One letter out in a three-letter word already scores below the usual pass
 * mark, so words that short get a lower one, unless what was heard is just as
 * close to another phrase in the lesson ("this" for a he word or a she word).
 */
export function passes(result: { score: number; target: number }, accept: string[], heard: string, phrases: string[], dialect: string): boolean {
	if (result.score >= WORD_PASS_SCORE) return true;
	if (result.score < SHORT_PASS_SCORE || foldForMatch(accept[result.target], dialect).length > SHORT_LETTERS) return false;
	return !phrases.some(
		(p) => scoreBest(accept, p, dialect).score < 100 && scoreWords(p, heard, dialect).score >= result.score
	);
}

export class GuidedRunner {
	/** The beat being played; where to start again after a pause. */
	beatIndex = 0;
	/** Phrases the learner moved past without getting right. */
	private review: Ask[] = [];
	/** The role-play so far, kept so a pause doesn't start it over. */
	private chat: { history: ChatTurn[]; lines: ChatLine[]; reply: TutorReply | null; done: Set<number> } | null = null;
	private reviewing = false;
	private turns: Partial<Record<CommonLine, number>> = {};

	constructor(
		private io: GuidedIO,
		private common: CommonLines,
		private dialect: string,
		private events: GuidedEvents,
		/** The lesson's phrases, from `lessonPhrases`. */
		private phrases: string[] = [],
		/** Wrong answers in Arabic before the tutor moves on. */
		private maxTries = MAX_TRIES
	) {}

	/** Plays a section from `from` to its end. */
	async run(step: GuidedStep, from: number, signal: AbortSignal): Promise<void> {
		this.beatIndex = from;
		this.reviewing = false;
		if ((step.roleplay || step.review) && this.review.length) await this.playReview(signal, step.roleplay ? 'review' : 'reviewWords');
		for (this.beatIndex = from; this.beatIndex < step.beats.length; this.beatIndex++) {
			await this.playBeat(step.beats[this.beatIndex], signal);
		}
		if (step.roleplay) await this.playRoleplay(step.roleplay, signal);
	}

	/** Where Skip goes: the next beat, or on from the review to the section it comes before. */
	nextIndex(): number {
		return this.reviewing ? this.beatIndex : this.beatIndex + 1;
	}

	private async say(segs: Seg[], signal: AbortSignal) {
		for (const seg of segs) {
			this.events.onView({ phase: 'speaking', caption: seg.text, captionLang: seg.lang });
			await this.io.play(seg, signal);
		}
	}

	/** One of the tutor's stock lines, taking the variants in turn. */
	private line(name: CommonLine): Seg[] {
		const n = this.turns[name] ?? 0;
		this.turns[name] = n + 1;
		const variants = this.common[name];
		return [variants[n % variants.length]];
	}

	private async playBeat(beat: Beat, signal: AbortSignal, isReview = false) {
		const { ask } = beat;
		const hidden = ask?.kind === 'english' ? 'english' : ask?.recall ? 'arabic' : ask?.read ? 'all but arabic' : null;
		for (;;) {
			this.events.onView({
				who: beat.who ?? '',
				phrase: beat.phrase ?? null,
				// The partner's own line is never the thing being recalled.
				hidden: beat.who && hidden === 'arabic' ? null : hidden,
				note: beat.note ?? null,
				letter: beat.letter ?? null,
				heard: '',
				error: ''
			});
			await this.say(beat.say, signal);
			if (!ask) return;
			this.events.onView({ who: '', phrase: ask.phrase, hidden });
			if ((await this.ask(ask, signal, isReview)) !== 'repeat') return;
		}
	}

	/**
	 * Records and transcribes one turn. Silence gets one nudge from the caller,
	 * then waits for a tap; so do repeated connection problems.
	 */
	private async hear(lang: 'ar' | 'en', nudge: Seg[], signal: AbortSignal): Promise<string> {
		let empty = 0;
		let failures = 0;
		for (;;) {
			this.events.onView({ phase: 'listening' });
			const audio = await this.io.listen(signal);
			let heard = '';
			if (audio) {
				this.events.onView({ phase: 'thinking' });
				try {
					heard = await this.io.transcribe(audio, lang, signal);
					this.events.onView({ error: '' });
				} catch (e) {
					if (!(e instanceof HearingError)) throw e;
					failures++;
					this.events.onView({ error: e.message });
					if (failures > 1) await this.wait(signal);
					else await this.say(this.line('trouble'), signal);
					continue;
				}
			}
			if (heard) {
				this.events.onView({ heard });
				return heard;
			}
			empty++;
			if (empty > 1) {
				await this.wait(signal);
				empty = 0;
			} else {
				await this.say(audio ? this.line('unclear') : [...this.line('nudge'), ...nudge], signal);
			}
		}
	}

	private async wait(signal: AbortSignal) {
		this.events.onView({ phase: 'waiting' });
		await this.io.waitForTap(signal);
	}

	private async ask(ask: Ask, signal: AbortSignal, isReview: boolean): Promise<'done' | 'repeat'> {
		const model = [ask.normal];
		const reveal = () => this.events.onView({ phrase: ask.phrase, hidden: null });
		let tries = 0;
		for (;;) {
			const heard = await this.hear(ask.kind === 'english' ? 'en' : 'ar', ask.recall || ask.read ? [] : model, signal);

			const command = parseCommand(heard);
			// "what" and "next" can be real English answers; an accepted answer always wins.
			if (command && !(ask.kind === 'english' && matchesEnglish(ask.accept, heard))) {
				this.events.onCommand?.(command);
				this.events.onView({ heard: '' });
				if (command === 'repeat') return 'repeat';
				if (command === 'skip') return 'done';
				if (command === 'meaning') {
					await this.say([ask.meaning, ...(ask.kind === 'english' ? [] : model)], signal);
					if (ask.kind === 'english') return 'done';
					continue;
				}
				reveal();
				if (command === 'slower') await this.say([ask.slow], signal);
				else if (ask.kind === 'english') {
					await this.say([ask.meaning], signal);
					return 'done';
				} else await this.say([...ask.help, ask.slow, ...this.line('again')], signal);
				continue;
			}

			tries++;
			if (ask.kind === 'english') {
				const passed = matchesEnglish(ask.accept, heard);
				this.events.onAttempt?.({ phrase: ask.phrase.arabic, kind: ask.kind, score: passed ? 100 : 0, passed, attempt: tries });
				if (passed) {
					await this.say(this.line('praise'), signal);
					return 'done';
				}
				if (tries >= 2) {
					await this.say([ask.meaning], signal);
					return 'done';
				}
				await this.say([...this.line('notQuite'), ask.slow, ...this.line('again')], signal);
				continue;
			}

			const result = scoreBest(ask.accept, heard, this.dialect);
			if (matchesExactly(ask.accept, heard)) result.score = 100;
			const passed = passes(result, ask.accept, heard, this.phrases, this.dialect);
			this.events.onAttempt?.({ phrase: ask.phrase.arabic, kind: ask.kind, score: result.score, passed, attempt: tries });
			reveal();
			if (passed) {
				await this.say(this.line(tries === 1 && result.score >= 90 ? 'great' : 'praise'), signal);
				return 'done';
			}
			if (tries >= this.maxTries || (isReview && tries >= 2)) {
				if (!isReview) this.review.push(ask);
				await this.say(this.line('moveOn'), signal);
				return 'done';
			}
			if (tries === 1) {
				// Name the word only when the rest was right; otherwise the whole phrase needs another go.
				const missed = result.target === 0 && result.missed.length === 1 && ask.words[result.missed[0]];
				await this.say(missed ? [...this.line('missedWord'), missed] : this.line('notQuite'), signal);
				await this.say([...ask.help, ask.slow, ...this.line('again')], signal);
			} else {
				await this.say([...this.line('slowly'), ask.slow], signal);
			}
		}
	}

	/** Brings back what they missed, once, before the last section. */
	private async playReview(signal: AbortSignal, intro: 'review' | 'reviewWords') {
		this.reviewing = true;
		await this.say(this.line(intro), signal);
		// Each one leaves the list as it starts, so a pause here doesn't repeat the ones already done.
		for (let n = 0; n < MAX_REVIEW && this.review.length; n++) {
			const ask = this.review.shift()!;
			await this.playBeat({ say: [ask.normal], phrase: ask.phrase, ask: { ...ask, recall: false, read: false } }, signal, true);
		}
		this.review = [];
		await this.say(this.line('reviewDone'), signal);
		this.reviewing = false;
	}

	private async playRoleplay(rp: Roleplay, signal: AbortSignal) {
		const chat = (this.chat ??= { history: [], lines: [], reply: null, done: new Set() });
		const { history, done } = chat;
		const add = (line: ChatLine) => {
			chat.lines.push(line);
			this.events.onView({ lines: [...chat.lines] });
		};
		const hint = () => {
			const i = rp.missions.findIndex((_, k) => !done.has(k));
			return i < 0 ? [] : [...this.line('youCouldSay'), rp.missions[i].hint];
		};
		const finish = async () => {
			this.chat = null;
			await this.say(this.line('roleplayDone'), signal);
		};
		this.events.onView({ missionsDone: [...done], lines: [...chat.lines], note: null, letter: null, heard: '' });

		for (;;) {
			// After a pause the last reply is still there: say it again instead of asking for a new one.
			if (!chat.reply) {
				this.events.onView({ phase: 'thinking' });
				chat.reply = await this.io.converse(rp, history, signal);
				history.push({ role: 'assistant', content: chat.reply.arabic });
				const { arabic, arabicTashkeel, transliteration, english } = chat.reply;
				add({ role: 'assistant', arabic, arabicTashkeel, transliteration, english });
			}
			const reply = chat.reply;
			reply.missionsDone.forEach((i) => i >= 0 && i < rp.missions.length && done.add(i));
			const show = () =>
				this.events.onView({
					phase: 'speaking',
					who: rp.partner,
					caption: '',
					phrase: { ...reply, arabicTashkeel: reply.arabicTashkeel ?? '' },
					hidden: null,
					heard: '',
					missionsDone: [...done]
				});
			show();
			await this.io.speak(reply.arabicTashkeel || reply.arabic, signal);
			const turns = history.filter((t) => t.role === 'user').length;
			if (done.size === rp.missions.length || turns >= MAX_ROLEPLAY_TURNS) return finish();

			let said = '';
			while (!said) {
				this.events.onView({ who: '' });
				const heard = await this.hear('ar', hint(), signal);
				const command = parseCommand(heard);
				if (!command) {
					said = heard;
					break;
				}
				this.events.onCommand?.(command);
				this.events.onView({ heard: '' });
				if (command === 'skip') return finish();
				if (command === 'help') await this.say(hint(), signal);
				else if (command === 'meaning') await this.say(this.line('onScreen'), signal);
				else {
					show();
					await this.io.speak(reply.arabicTashkeel || reply.arabic, signal);
				}
			}
			history.push({ role: 'user', content: said });
			add({ role: 'user', arabic: said });
			chat.reply = null;
		}
	}
}
