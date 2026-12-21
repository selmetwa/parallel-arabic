/**
 * The shape of a story chapter (docs/plans/2026-12-20-neighborhood-story.md).
 * A chapter teaches a few phrases, then plays one or more scenes with the
 * cast, then wraps up. Chapters are data: adding one needs no code.
 */
import type { Turn, ScenarioLine } from '$lib/games/room-hunt/scenarios/scenario';
import type { CharacterId } from '../cast';

/** Maps you walk around, and the places a conversation can move to once it starts. */
export type WalkPlace = 'airport' | 'street';
export type BackdropPlace = 'taxi' | 'flat' | 'classroom';

export interface Phrase {
	/** Also the audio file name. */
	id: string;
	arabic: string;
	transliteration: string;
	english: string;
}

/** How much help a chapter gives. It fades from chapter 0 to the A1 big day. */
export interface Support {
	/** English under the Arabic: always, a tap away, or not at all. */
	english: 'shown' | 'tap' | 'hidden';
	translit: 'shown' | 'hidden';
	/** Replies to tap: always there, behind a Help button, or none (speak it). */
	suggestions: 'shown' | 'help' | 'none';
	/** Characters' audio plays a little slower. */
	slow: boolean;
}

/** A fixed conversation, for learners with no Arabic yet. Run by the Scenarios engine. */
export interface StoryScript {
	/** Audio lives at /neighborhood/audio/{id}/{lineId}.mp3. */
	id: string;
	lines: Record<string, ScenarioLine>;
	turns: Turn[];
	/** The Egyptian Arabic for every line; `fem` where a woman player says or hears it differently. */
	text: Record<string, { arabic: string; transliteration: string; fem?: { arabic: string; transliteration: string; english: string } }>;
}

interface BaseScene {
	characterId: CharacterId;
	/** The map where you walk up to them. */
	place: WalkPlace;
	/** Where the conversation happens once it starts (in the taxi, inside the flat). Else right there on the map. */
	backdrop?: BackdropPlace;
	/** One line for the tracker: "Find Am Sayed by the door". */
	brief: string;
	/** Others who are there too (Youssef, next to you when you bring him home). */
	with?: CharacterId[];
}

export interface ScriptedScene extends BaseScene {
	mode: 'scripted';
	script: StoryScript;
}

export interface TalkScene extends BaseScene {
	/** Guided: tap replies and plenty of help. Open: the player leads. */
	mode: 'guided' | 'open';
	/** What's going on, for the character's prompt. */
	setting: string;
	/** In English; the player says each one in Arabic. */
	goals: string[];
	/** Words from the chapter's units the character should use and draw out. */
	targetWords: string[];
}

export type Scene = ScriptedScene | TalkScene;

export interface Chapter {
	id: string;
	number: number;
	level: 'A1';
	title: string;
	/** One line for the chapter card. */
	brief: string;
	/** Curriculum topic ids (src/lib/data/curriculum-egyptian-v2.ts), marked done with the chapter. */
	units: string[];
	/** The map the chapter starts on. */
	walk: WalkPlace;
	learn: Phrase[];
	scenes: Scene[];
	support: Support;
	after: string[];
	/** Street news once it's done, so the neighbors can bring it up. */
	doneEvent: string;
}

/**
 * One step of a chapter (docs/plans/2026-12-19-neighborhood-lessons.md). The
 * course units' material comes first, built by scripts/build-neighborhood-story.ts;
 * then the chapter's own story phrases and scenes.
 */
export type Beat =
	/** A part of the unit's lesson: its words and drills, in a panel. */
	| { kind: 'lesson'; unit: string; part: number; title: string }
	/** Practise the unit with someone in the world: its exchanges, conversations or a passage to read. */
	| {
			kind: 'practice';
			unit: string;
			mode: 'exchanges' | 'conversation' | 'reading';
			characterId: CharacterId;
			/** 'phone': they call you, and it opens by itself. */
			place: WalkPlace | 'phone';
			brief: string;
	  }
	/** The chapter's story phrases, before its scenes. */
	| { kind: 'learn' }
	/** A story scene: `index` into the chapter's scenes. */
	| { kind: 'scene'; index: number };

/** A beat you walk up to someone for. */
export function walkedTo(beat: Beat | undefined, chapter: Chapter): { characterId: CharacterId; place: WalkPlace } | null {
	if (beat?.kind === 'practice' && beat.place !== 'phone') return { characterId: beat.characterId, place: beat.place };
	if (beat?.kind === 'scene') {
		const scene = chapter.scenes[beat.index];
		return { characterId: scene.characterId, place: scene.place };
	}
	return null;
}
