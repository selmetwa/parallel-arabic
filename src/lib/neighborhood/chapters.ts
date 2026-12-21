/**
 * The story: chapters in order, and where the player is in them. All pure, so
 * the page (signed out, kept in the browser) and the server (signed in) move
 * through the story the same way.
 *
 * A chapter is a list of beats (story/types.ts): its units' lessons and
 * practice, then its story phrases and scenes. The player goes beat 0 … beat n,
 * then the wrap-up (beat === beats.length), then the chapter is done.
 */
import { CHARACTER_IDS, type CharacterId } from './cast';
import { pushEvent } from './memory';
import { A1_CHAPTERS } from './story/a1';
import outline from './story/a1/outline.generated.json';
import { walkedTo, type Beat, type Chapter, type Phrase, type Scene, type TalkScene, type WalkPlace } from './story/types';

export const CHAPTERS: Chapter[] = A1_CHAPTERS;

type UnitOutline = { title: string; vocab: Omit<Phrase, 'id'>[]; beats: Omit<Extract<Beat, { kind: 'lesson' | 'practice' }>, 'unit'>[] };
const UNITS = outline as unknown as Record<string, UnitOutline>;

/**
 * The player's gender, for the Arabic forms used with them. 'x': rather not say
 * (the course's own forms, which are masculine). Null: not asked yet.
 */
export type Gender = 'm' | 'f' | 'x' | null;
const GENDERS: Gender[] = ['m', 'f', 'x'];

export interface StoryState {
	/** The chapter being played, or null between chapters. */
	chapter: string | null;
	/** Index into the chapter's beats; beats.length is the wrap-up. */
	beat: number;
	done: string[];
}

export interface WorldState {
	/** Goals done per beat, keyed `${chapterId}:${beatIndex}`. A beat without goals is [0] once played. */
	goals: Record<string, number[]>;
	/** Street news, newest first. */
	events: string[];
	story: StoryState;
	gender: Gender;
}

export function emptyWorld(): WorldState {
	return { goals: {}, events: [], story: { chapter: null, beat: 0, done: [] }, gender: null };
}

export function getChapter(id: string | null | undefined): Chapter | undefined {
	return CHAPTERS.find((c) => c.id === id);
}

const beatCache = new Map<string, Beat[]>();

/** Every beat of a chapter, in order. */
export function beatsOf(chapter: Chapter): Beat[] {
	let beats = beatCache.get(chapter.id);
	if (!beats) {
		beats = [
			...chapter.units.flatMap((unit) => (UNITS[unit]?.beats ?? []).map((b) => ({ ...b, unit }) as Beat)),
			...(chapter.learn.length ? [{ kind: 'learn' } as const] : []),
			...chapter.scenes.map((_, index) => ({ kind: 'scene', index }) as const)
		];
		beatCache.set(chapter.id, beats);
	}
	return beats;
}

/** The words a chapter teaches: its units' vocab, then its story phrases. Saved to Review when it's done. */
export function chapterWords(chapter: Chapter): Omit<Phrase, 'id'>[] {
	return [...chapter.units.flatMap((u) => UNITS[u]?.vocab ?? []), ...chapter.learn];
}

export const unitTitle = (unit: string) => UNITS[unit]?.title ?? unit;

export const sceneKey = (chapterId: string, beat: number) => `${chapterId}:${beat}`;

/** The story scene a beat plays, if it is one. */
export function sceneOf(chapter: Chapter, beat: Beat | undefined): Scene | undefined {
	return beat?.kind === 'scene' ? chapter.scenes[beat.index] : undefined;
}

/** A live conversation's goals; every other beat is one thing to do. */
export function goalCount(chapter: Chapter, beat: Beat): number {
	const scene = sceneOf(chapter, beat);
	return scene && scene.mode !== 'scripted' ? scene.goals.length : 1;
}

export function beatDone(world: WorldState, chapterId: string, index: number): boolean {
	const chapter = getChapter(chapterId);
	const beat = chapter && beatsOf(chapter)[index];
	if (!chapter || !beat) return false;
	const done = world.goals[sceneKey(chapterId, index)] ?? [];
	return Array.from({ length: goalCount(chapter, beat) }, (_, i) => i).every((i) => done.includes(i));
}

export function chapterDone(world: WorldState, id: string): boolean {
	return world.story.done.includes(id);
}

/** Chapters the player may start now: not done, everything before them done. */
export function openChapters(world: WorldState): Chapter[] {
	return CHAPTERS.filter((c) => !chapterDone(world, c.id) && c.after.every((id) => chapterDone(world, id)));
}

/** The chapter being played, or the next one to play. */
export function currentChapter(world: WorldState): Chapter | undefined {
	return getChapter(world.story.chapter) ?? openChapters(world)[0];
}

export function storyFinished(world: WorldState): boolean {
	return CHAPTERS.every((c) => chapterDone(world, c.id));
}

/** The beat being played, if a chapter is in play and not at its wrap-up. */
export function currentBeat(world: WorldState): Beat | undefined {
	const chapter = getChapter(world.story.chapter);
	return chapter ? beatsOf(chapter)[world.story.beat] : undefined;
}

/** The story scene being played, if the current beat is one. */
export function currentScene(world: WorldState): Scene | undefined {
	const chapter = getChapter(world.story.chapter);
	return chapter && sceneOf(chapter, currentBeat(world));
}

/** The live conversation being played, if the current beat is one. */
export function currentTalk(world: WorldState): TalkScene | undefined {
	const scene = currentScene(world);
	return scene && scene.mode !== 'scripted' ? scene : undefined;
}

export function atWrap(world: WorldState): boolean {
	const chapter = getChapter(world.story.chapter);
	return !!chapter && world.story.beat >= beatsOf(chapter).length;
}

/** Which map to show: where the next walked-to beat is, else where the chapter starts. */
export function placeFor(world: WorldState): WalkPlace {
	const chapter = getChapter(world.story.chapter);
	if (chapter) {
		const beats = beatsOf(chapter);
		for (let i = world.story.beat; i < beats.length; i++) {
			const walk = walkedTo(beats[i], chapter);
			if (walk) return walk.place;
		}
		// At the wrap-up, stay where the last scene was.
		for (let i = beats.length - 1; i >= 0; i--) {
			const walk = walkedTo(beats[i], chapter);
			if (walk) return walk.place;
		}
	}
	return currentChapter(world)?.walk ?? 'street';
}

/**
 * Starts a chapter at its first beat. Any open chapter can be started, so
 * "I know some Arabic" can skip ahead by marking earlier ones done first.
 */
export function startChapter(world: WorldState, id: string): WorldState {
	const chapter = getChapter(id);
	if (!chapter || chapterDone(world, id)) return world;
	return { ...world, story: { ...world.story, chapter: id, beat: 0 } };
}

/** Marks chapters done without playing them (skipping ahead), for every chapter before `id`. */
export function skipTo(world: WorldState, id: string): WorldState {
	const index = CHAPTERS.findIndex((c) => c.id === id);
	if (index < 0) return world;
	const done = [...new Set([...world.story.done, ...CHAPTERS.slice(0, index).map((c) => c.id)])];
	return startChapter({ ...world, story: { ...world.story, done } }, id);
}

/** The state with these goals of a beat marked done. Same state back when nothing changed. */
export function markGoals(world: WorldState, chapterId: string, index: number, goals: number[]): WorldState {
	const chapter = getChapter(chapterId);
	const beat = chapter && beatsOf(chapter)[index];
	if (!chapter || !beat) return world;
	const key = sceneKey(chapterId, index);
	const before = world.goals[key] ?? [];
	const valid = goals.filter((i) => Number.isInteger(i) && i >= 0 && i < goalCount(chapter, beat));
	const after = [...new Set([...before, ...valid])].sort((a, b) => a - b);
	if (after.length === before.length) return world;
	return { ...world, goals: { ...world.goals, [key]: after } };
}

/**
 * The next beat of the chapter being played. A beat only moves on once it's
 * done; the wrap-up finishes the chapter and adds its news.
 */
export function advance(world: WorldState): WorldState {
	const chapter = getChapter(world.story.chapter);
	if (!chapter) return world;
	const { beat } = world.story;
	if (beat < beatsOf(chapter).length) {
		if (!beatDone(world, chapter.id, beat)) return world;
		return { ...world, story: { ...world.story, beat: beat + 1 } };
	}
	return {
		...world,
		events: pushEvent(world.events, chapter.doneEvent),
		story: { chapter: null, beat: 0, done: [...new Set([...world.story.done, chapter.id])] }
	};
}

/** People met in the story scenes of finished chapters: the player can drop by and chat with them. */
export function metCharacters(world: WorldState): CharacterId[] {
	const met = new Set<CharacterId>();
	for (const id of world.story.done) for (const s of getChapter(id)?.scenes ?? []) met.add(s.characterId);
	return CHARACTER_IDS.filter((id) => met.has(id));
}

/** Who to put a "!" over: whoever the current beat sends you to, until it's done. */
export function sceneTarget(world: WorldState): CharacterId | null {
	const chapter = getChapter(world.story.chapter);
	if (!chapter || beatDone(world, chapter.id, world.story.beat)) return null;
	return walkedTo(currentBeat(world), chapter)?.characterId ?? null;
}

/** A stored world, made safe: unknown chapters and bad goal numbers are dropped. */
export function parseWorld(raw: unknown): WorldState {
	const world = emptyWorld();
	if (!raw || typeof raw !== 'object') return world;
	const { goals, events, story, gender } = raw as { goals?: unknown; events?: unknown; story?: unknown; gender?: unknown };
	if (goals && typeof goals === 'object') {
		for (const [key, list] of Object.entries(goals)) {
			const [chapterId, index] = key.split(':');
			const chapter = getChapter(chapterId);
			const beat = chapter && beatsOf(chapter)[Number(index)];
			if (!chapter || !beat || !Array.isArray(list)) continue;
			world.goals[key] = [
				...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < goalCount(chapter, beat)))
			];
		}
	}
	if (Array.isArray(events)) world.events = events.filter((e): e is string => typeof e === 'string').slice(0, 20);
	if (story && typeof story === 'object') {
		const s = story as Partial<StoryState>;
		const done = Array.isArray(s.done) ? s.done.filter((id) => typeof id === 'string' && getChapter(id)) : [];
		const chapter = getChapter(s.chapter);
		const beat = Number.isInteger(s.beat) && chapter && s.beat! >= 0 && s.beat! <= beatsOf(chapter).length ? s.beat! : 0;
		world.story = chapter && !done.includes(chapter.id) ? { chapter: chapter.id, beat, done } : { chapter: null, beat: 0, done };
	}
	if (GENDERS.includes(gender as Gender)) world.gender = gender as Gender;
	return world;
}

export type StoryAction = 'start' | 'skip' | 'beat-done' | 'advance' | 'gender';

/**
 * One move through the story, the same on the server (signed in) and in the
 * browser (signed out). `finished` is the chapter this move completed.
 * `value` is the gender for 'gender', the chapter id for everything else.
 */
export function applyAction(world: WorldState, action: StoryAction, value: string): { world: WorldState; finished: string | null } {
	if (action === 'gender') {
		const gender = GENDERS.includes(value as Gender) ? (value as Gender) : null;
		return { world: gender === world.gender ? world : { ...world, gender }, finished: null };
	}
	if (action === 'start') return { world: startChapter(world, value), finished: null };
	if (action === 'skip') return { world: skipTo(world, value), finished: null };
	// The rest only apply to the chapter in play.
	if (world.story.chapter !== value) return { world, finished: null };
	if (action === 'beat-done') {
		// Live conversations are marked from what the player said (/api/neighborhood/talk), never from here.
		if (currentTalk(world) || atWrap(world)) return { world, finished: null };
		return { world: markGoals(world, value, world.story.beat, [0]), finished: null };
	}
	const wasWrap = atWrap(world);
	const next = advance(world);
	return { world: next, finished: wasWrap && next.story.done.includes(value) ? value : null };
}
