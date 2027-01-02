/**
 * Turns a guided lesson draft (content/guided/<dialect>/<topicId>.txt) into the
 * steps the player runs, plus the list of clips to record.
 */
import { spellForSpeech } from '../../src/lib/utils/speech-spelling';
import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { stripArabicDiacritics } from '../../src/lib/utils/arabic-normalization';
import { NATIVE_VOICE_ID, TUTOR_VOICE } from '../../src/lib/guided/voices';
import { lessonLetter } from '../../src/lib/data/alphabet/lessons';
import { LETTER_KEYS } from '../../src/lib/data/alphabet/letters';
import { parseCommand } from '../../src/lib/guided/commands';
import { scoreBest } from '../../src/lib/utils/word-score';
import type { Ask, Beat, GuidedScript, GuidedStep, Phrase, Roleplay, Seg } from '../../src/lib/guided/types';

export type Voice = 'tutor' | 'native' | 'slow' | 'partner' | 'partner-m';
export interface Clip {
	id: string;
	voice: Voice;
	text: string;
}

/** The scene brief from the unit's speaking source, for the live role-play. */
export interface Brief {
	situation: string;
	studentRole: string;
	otherRole: string;
	goalEnglish: string;
}

/** The turn sound, demonstrated by the tutor; the player makes it, so there's no recording. */
export const CHIME: Seg = { clip: 'chime', text: '♪', lang: 'en' };

/** Clips redone after they were uploaded, with their take number. A new take needs a new name: browsers keep the old file. */
const RETAKES: Record<string, number> = existsSync('content/guided/retakes.json')
	? JSON.parse(readFileSync('content/guided/retakes.json', 'utf-8'))
	: {};

export class ClipList {
	clips = new Map<string, Clip>();
	constructor(private dialect: string) {}

	add(voice: Voice, text: string): Seg {
		// The voice is part of the name, so choosing another one records its clips again.
		const native = voice.startsWith('partner') ? undefined : NATIVE_VOICE_ID[this.dialect];
		const scope = voice === 'tutor' ? `tutor:${TUTOR_VOICE}` : [this.dialect, voice, native].filter(Boolean).join(':');
		// Named by what the voice reads, so a clip is recorded again when its speech spelling changes.
		const spoken = voice === 'tutor' ? text : spellForSpeech(text, this.dialect);
		const hash = createHash('sha256').update(`${scope}|${spoken}`).digest('hex').slice(0, 16);
		const id = RETAKES[hash] ? `${hash}-${RETAKES[hash]}` : hash;
		this.clips.set(id, { id, voice, text });
		return { clip: id, text, lang: voice === 'tutor' ? 'en' : 'ar' };
	}
}

const cells = (s: string) => s.split('|').map((c) => c.trim());
const list = (s: string | undefined) => (s ?? '').split(';').map((x) => x.trim()).filter(Boolean);

export function parseCommon(text: string, clips: ClipList): Record<string, Seg[]> {
	const out: Record<string, Seg[]> = {};
	for (const raw of text.split('\n')) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) continue;
		const [, name, body] = line.match(/^(\w+):\s*(.+)$/) ?? [];
		if (!name) throw new Error(`common: can't read "${line}"`);
		const arabic = body.match(/^\{ar:\s*(.+)\}$/)?.[1];
		(out[name] ??= []).push(clips.add(arabic ? 'native' : 'tutor', arabic ?? body));
	}
	return out;
}

export function parseGuided(text: string, clips: ClipList, brief?: Brief): GuidedStep[] {
	const phrases = new Map<string, { phrase: Phrase; accept: string[] }>();
	const steps: GuidedStep[] = [];
	const missions: Roleplay['missions'] = [];
	/** Who the scenes are with, and who the role-play is with when that is someone else. */
	let partner: { name: string; gender: 'f' | 'm' } | null = null;
	let roleplayer: typeof partner = null;

	text.split('\n').forEach((raw, n) => {
		const line = raw.trim();
		const fail = (why: string): never => {
			throw new Error(`line ${n + 1}: ${why}: ${line}`);
		};
		if (!line || line.startsWith('#')) return;

		const get = (id: string) => phrases.get(id) ?? fail(`unknown phrase "${id}"`);
		const step = () => steps[steps.length - 1] ?? fail('no @section yet');
		const lastBeat = () => step().beats[step().beats.length - 1] ?? fail('nothing said yet');

		/** Text with {phrase} references → clips, and the last phrase referred to. */
		const segments = (body: string, partnerVoice: boolean) => {
			const segs: Seg[] = [];
			let phrase: Phrase | undefined;
			for (const part of body.split(/(\{[^}]+\})/)) {
				const ref = part.match(/^\{([^:}]+)(:slow)?\}$/);
				if (!ref) {
					if (part.trim()) segs.push(clips.add('tutor', part.trim()));
				} else if (ref[1] === 'chime') {
					segs.push(CHIME);
				} else {
					phrase = get(ref[1]).phrase;
					segs.push(clips.add(partnerVoice ? (partner?.gender === 'm' ? 'partner-m' : 'partner') : ref[2] ? 'slow' : 'native', phrase.arabicTashkeel));
				}
			}
			return { segs, phrase };
		};
		const ask = (id: string, kind: Ask['kind'], accept: string[], mode?: string): Ask => {
			const { phrase } = get(id);
			const tokens = phrase.arabicTashkeel.split(/\s+/);
			return {
				kind,
				phrase,
				accept,
				recall: mode === 'recall',
				...(mode === 'read' && { read: true }),
				normal: clips.add('native', phrase.arabicTashkeel),
				slow: clips.add('slow', phrase.arabicTashkeel),
				meaning: clips.add('tutor', `It means: ${phrase.english.replace(/\((.+?)\)/g, ', $1').replace(/\??\s*,/g, ',')}.`.replace('?.', '?')),
				words: kind === 'arabic' && tokens.length > 1 ? tokens.map((t) => clips.add('native', t)) : [],
				help: []
			};
		};
		const attach = (a: Ask) => {
			if (lastBeat().ask) step().beats.push({ say: [] });
			const beat = lastBeat();
			beat.ask = a;
			// The scene partner's line stays on screen; otherwise show what they're about to say.
			if (!beat.who) beat.phrase = a.phrase;
		};

		if (line.startsWith('@')) {
			const [, tag, body] = line.match(/^@(\w+)\s*(.*)$/) ?? fail('bad tag');
			if (tag === 'partner' || tag === 'roleplayer') {
				const [name, gender] = cells(body);
				if (gender !== 'f' && gender !== 'm') fail('needs name | f or m');
				if (tag === 'partner') partner = { name, gender: gender as 'f' | 'm' };
				else roleplayer = { name, gender: gender as 'f' | 'm' };
			}
			else if (tag === 'phrase') {
				const [id, tashkeel, transliteration, english, alts] = cells(body);
				if (!english) fail('a phrase needs id | arabic | transliteration | english');
				const arabic = stripArabicDiacritics(tashkeel);
				phrases.set(id, {
					phrase: { arabic, arabicTashkeel: tashkeel, transliteration, english },
					accept: [arabic, ...list(alts)]
				});
			} else if (tag === 'section') steps.push({ type: 'guided', title: body, beats: [] });
			else if (tag === 'mission') {
				const [id, what] = cells(body);
				const { phrase } = get(id);
				missions.push({ text: what, phrase, hint: clips.add('native', phrase.arabicTashkeel) });
			} else if (tag === 'review') step().review = true;
			else fail('unknown tag');
			return;
		}

		const [, tag, body] = line.match(/^([A-Z]+):\s*(.+)$/) ?? fail("can't read");
		if (tag === 'T' || tag === 'M') {
			const { segs, phrase } = segments(body, tag === 'M');
			const beat: Beat = { say: segs };
			if (phrase) beat.phrase = phrase;
			if (tag === 'M') beat.who = partner?.name ?? fail('no @partner');
			step().beats.push(beat);
		} else if (tag === 'NOTE') {
			const [letter, what] = cells(body);
			lastBeat().note = { letter, text: what };
		} else if (tag === 'LETTER') {
			const key = LETTER_KEYS.find((k) => k === body) ?? fail('unknown letter');
			const { glyph, forms } = lessonLetter(key, 'egyptian-arabic');
			lastBeat().letter = { glyph, forms };
		} else if (tag === 'YOU') {
			const [id, mode] = body.split(/\s+/);
			if (mode && mode !== 'recall' && mode !== 'read') fail('only "recall" or "read" can follow the phrase');
			attach(ask(id, 'arabic', get(id).accept, mode));
		} else if (tag === 'ENG') {
			const [id, accept] = cells(body);
			attach(ask(id, 'english', list(accept)));
		} else if (tag === 'HELP') {
			const a = lastBeat().ask ?? fail('HELP must follow YOU');
			a.help = segments(body, false).segs;
		} else fail('unknown line');
	});

	const actor = (roleplayer ?? partner) as { name: string; gender: 'f' | 'm' } | null;
	if (missions.length) {
		if (!actor) throw new Error('no @partner for the role-play');
		if (!brief) throw new Error('no speaking source for the role-play');
		const { situation, studentRole, otherRole, goalEnglish } = brief;
		steps[steps.length - 1].roleplay = {
			situation, studentRole, otherRole, goalEnglish,
			partner: actor.name,
			partnerGender: actor.gender,
			missions
		};
	}
	return steps;
}

/** Alphabet lessons (alphabet-1…) have no speaking source and no role-play. */
export const isAlphabet = (topicId: string) => topicId.startsWith('alphabet-');

/** The tutor page's voice-led scenarios (scenario-<id>). Their brief sits next to the draft: no course unit is behind them. */
export const isScenario = (topicId: string) => topicId.startsWith('scenario-');

/** Mistakes in a draft that would only show up while someone is playing it. */
export function checkGuided({ topicId, steps, dialect }: GuidedScript): string[] {
	const problems: string[] = [];
	if (!isAlphabet(topicId) && !steps[steps.length - 1].roleplay) problems.push('no @mission: the lesson must end in a role-play');
	for (const step of steps) {
		if (!step.beats.length) problems.push(`section "${step.title}" is empty`);
		for (const beat of step.beats) {
			for (const seg of beat.say) {
				if (seg.lang === 'en' && /[\u0600-\u06FF]/.test(seg.text)) problems.push(`the English voice would read Arabic: "${seg.text}"`);
			}
			const { ask } = beat;
			if (ask?.kind !== 'arabic') continue;
			if (scoreBest(ask.accept, ask.phrase.arabic, dialect).score < 100) problems.push(`"${ask.phrase.arabic}" fails its own check`);
			if (parseCommand(ask.phrase.arabic)) problems.push(`"${ask.phrase.arabic}" is a voice command`);
		}
	}
	return problems;
}
