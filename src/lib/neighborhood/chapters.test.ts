import { describe, expect, it } from 'vitest';
import { curriculumEgyptianV2 } from '$lib/data/curriculum-egyptian-v2';
import { createScenarioState, currentTurn, reply, scenarioDone } from '$lib/games/room-hunt/scenarios/scenario';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
	CHAPTERS,
	advance,
	applyAction,
	atWrap,
	beatsOf,
	chapterWords,
	currentBeat,
	goalCount,
	currentChapter,
	currentScene,
	emptyWorld,
	markGoals,
	metCharacters,
	openChapters,
	parseWorld,
	placeFor,
	sceneTarget,
	skipTo,
	startChapter,
	type WorldState
} from './chapters';
import { MAX_FACTS, mergeFacts, parseMemories, pushEvent } from './memory';
import { CAST } from './cast';
import { UNIT_CAST } from './story/a1/units';

const chapterOf = (id: string) => CHAPTERS.find((c) => c.id === id)!;

/** Plays a chapter start to finish: every beat, then the wrap-up. */
function play(world: WorldState, id: string): WorldState {
	let w = startChapter(world, id);
	const chapter = chapterOf(id);
	beatsOf(chapter).forEach((beat, i) => {
		w = advance(markGoals(w, id, i, Array.from({ length: goalCount(chapter, beat) }, (_, g) => g)));
	});
	return advance(w);
}

/** Plays every beat of a chapter up to (not including) the first story scene. */
function toScenes(world: WorldState, id: string): WorldState {
	let w = startChapter(world, id);
	const chapter = chapterOf(id);
	for (const [i, beat] of beatsOf(chapter).entries()) {
		if (beat.kind === 'scene') break;
		w = advance(markGoals(w, id, i, [0]));
	}
	return w;
}

describe('A1 story', () => {
	it('has 11 chapters in order, each unlocked by the one before', () => {
		expect(CHAPTERS.map((c) => c.number)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
		CHAPTERS.forEach((c, i) => expect(c.after).toEqual(i === 0 ? [] : [CHAPTERS[i - 1].id]));
	});

	it('covers every A1 unit once, and only real ones', () => {
		const a1 = curriculumEgyptianV2.find((m) => m.level === 'A1')!.topics.map((t) => t.id);
		const used = CHAPTERS.flatMap((c) => c.units);
		expect([...used].sort()).toEqual([...a1].sort());
	});

	it('gives every chapter phrases to learn, with unique ids', () => {
		for (const c of CHAPTERS) {
			expect(c.learn.length, c.id).toBeGreaterThanOrEqual(4);
			expect(new Set(c.learn.map((p) => p.id)).size, c.id).toBe(c.learn.length);
		}
	});

	it("builds every unit's lesson and practice into its chapter, before the story", () => {
		for (const c of CHAPTERS) {
			const beats = beatsOf(c);
			for (const unit of c.units) {
				const own = beats.filter((b) => 'unit' in b && b.unit === unit);
				expect(own.filter((b) => b.kind === 'lesson').length, unit).toBeGreaterThanOrEqual(1);
				if (UNIT_CAST[unit]) expect(own.filter((b) => b.kind === 'practice').map((b) => b.kind === 'practice' && b.mode), unit).toEqual(['exchanges', 'conversation', 'reading']);
				expect(existsSync(join(process.cwd(), 'static/neighborhood/story/a1', `${unit}.json`)), unit).toBe(true);
			}
			const firstScene = beats.findIndex((b) => b.kind === 'scene');
			expect(beats.slice(firstScene).every((b) => b.kind === 'scene'), c.id).toBe(true);
			expect(chapterWords(c).length, c.id).toBeGreaterThan(c.learn.length - 1);
		}
	});

	it('gives every generated exchange a right reply and a wrong one', () => {
		for (const unit of Object.keys(UNIT_CAST)) {
			const content = JSON.parse(readFileSync(join(process.cwd(), 'static/neighborhood/story/a1', `${unit}.json`), 'utf-8'));
			for (const turn of content.exchanges.turns) {
				expect(turn.choices.filter((c: { ok: boolean }) => c.ok), `${unit} ${turn.id}`).toHaveLength(1);
				expect(turn.choices.length, `${unit} ${turn.id}`).toBeGreaterThanOrEqual(2);
			}
		}
	});

	it('only uses known characters', () => {
		for (const c of CHAPTERS) for (const s of c.scenes) expect(CAST[s.characterId], c.id).toBeDefined();
		for (const u of Object.values(UNIT_CAST)) expect(CAST[u.characterId]).toBeDefined();
	});

	describe('scripts', () => {
		const scripted = CHAPTERS.flatMap((c) => c.scenes.flatMap((s) => (s.mode === 'scripted' ? [s.script] : [])));

		it('are chapters 0 to 2', () => {
			expect(scripted.map((s) => s.id)).toEqual(['a1-landing', 'a1-taxi', 'a1-meet-sayed']);
		});

		it.each(scripted.map((s) => [s.id, s] as const))('%s has Arabic for every line and a sorry line', (_, script) => {
			expect(script.lines.sorry?.speaker).toBe('npc');
			for (const id of Object.keys(script.lines)) {
				expect(script.text[id]?.arabic, id).toBeTruthy();
				expect(script.text[id]?.transliteration, id).toBeTruthy();
			}
			for (const turn of script.turns) {
				expect(script.lines[turn.npc]?.speaker, turn.id).toBe('npc');
				expect(turn.choices.some((c) => c.ok), turn.id).toBe(true);
				expect(turn.choices.some((c) => !c.ok), turn.id).toBe(true);
				for (const choice of turn.choices) {
					expect(script.lines[choice.line]?.speaker, choice.line).toBe('you');
					if (choice.reply) expect(script.lines[choice.reply]?.speaker, choice.reply).toBe('npc');
				}
			}
		});

		it.each(scripted.map((s) => [s.id, s] as const))('%s can be played to the end', (_, script) => {
			const state = createScenarioState();
			let guard = 0;
			while (!scenarioDone(script, state) && guard++ < 50) {
				reply(script, state, currentTurn(script, state)!.choices.find((c) => c.ok)!.line);
			}
			expect(scenarioDone(script, state)).toBe(true);
		});
	});
});

describe('story state', () => {
	it('starts at the landing, at the airport', () => {
		const w = emptyWorld();
		expect(currentChapter(w)?.id).toBe('a1-landing');
		expect(openChapters(w).map((c) => c.id)).toEqual(['a1-landing']);
		expect(placeFor(w)).toBe('airport');
	});

	it('goes beat by beat, then wraps up', () => {
		let w = startChapter(emptyWorld(), 'a1-landing');
		expect(w.story).toMatchObject({ chapter: 'a1-landing', beat: 0 });
		expect(currentBeat(w)?.kind).toBe('learn');
		expect(advance(w)).toBe(w); // nothing done yet
		w = advance(markGoals(w, 'a1-landing', 0, [0]));
		expect(currentScene(w)?.characterId).toBe('officer');
		expect(sceneTarget(w)).toBe('officer');
		w = advance(markGoals(w, 'a1-landing', 1, [0]));
		expect(atWrap(w)).toBe(true);
		w = advance(w);
		expect(w.story).toEqual({ chapter: null, beat: 0, done: ['a1-landing'] });
		expect(w.events).toHaveLength(1);
		expect(currentChapter(w)?.id).toBe('a1-taxi');
	});

	it('sends you to the unit partner for practice, and to the kerb for the taxi', () => {
		let w = startChapter(play(emptyWorld(), 'a1-landing'), 'a1-taxi');
		expect(currentBeat(w)?.kind).toBe('lesson');
		expect(sceneTarget(w)).toBeNull();
		w = advance(markGoals(w, 'a1-taxi', 0, [0]));
		expect(currentBeat(w)).toMatchObject({ kind: 'practice', mode: 'exchanges', characterId: 'hamada' });
		expect(sceneTarget(w)).toBe('hamada');
		w = toScenes(play(emptyWorld(), 'a1-landing'), 'a1-taxi');
		expect(currentScene(w)?.characterId).toBe('reda');
		expect(placeFor(w)).toBe('airport');
	});

	it('marks only beats that are not live conversations from the page', () => {
		const w = toScenes(skipTo(emptyWorld(), 'a1-flat'), 'a1-flat');
		expect(currentScene(w)?.mode).toBe('guided');
		expect(applyAction(w, 'beat-done', 'a1-flat').world).toBe(w);
		expect(applyAction(w, 'beat-done', 'a1-taxi').world).toBe(w);
	});

	it('keeps the player gender', () => {
		const w = applyAction(emptyWorld(), 'gender', 'f').world;
		expect(w.gender).toBe('f');
		expect(parseWorld(JSON.parse(JSON.stringify(w))).gender).toBe('f');
		expect(applyAction(w, 'gender', 'x').world.gender).toBe('x');
		expect(applyAction(w, 'gender', 'nope').world.gender).toBeNull();
	});

	it('moves to the street for Am Sayed, and plays every scene of the big day', () => {
		let w = emptyWorld();
		for (const c of CHAPTERS.slice(0, 2)) w = play(w, c.id);
		expect(placeFor(w)).toBe('street');
		for (const c of CHAPTERS.slice(2, 10)) w = play(w, c.id);
		w = toScenes(w, 'a1-big-day');
		expect(placeFor(w)).toBe('airport');
		const first = w.story.beat;
		w = advance(markGoals(w, 'a1-big-day', first, [0, 1, 2, 3]));
		// Home by taxi, from the kerb outside arrivals.
		expect(currentScene(w)?.characterId).toBe('reda');
		expect(placeFor(w)).toBe('airport');
		w = advance(markGoals(w, 'a1-big-day', first + 1, [0, 1, 2]));
		expect(placeFor(w)).toBe('street');
	});

	it('remembers who the player has met', () => {
		const w = play(play(play(emptyWorld(), 'a1-landing'), 'a1-taxi'), 'a1-meet-sayed');
		expect(metCharacters(w)).toEqual(['sayed', 'officer', 'reda']);
	});

	it('skips ahead for players who know some Arabic', () => {
		const w = skipTo(emptyWorld(), 'a1-breakfast');
		expect(w.story.done).toEqual(['a1-landing', 'a1-taxi', 'a1-meet-sayed', 'a1-flat']);
		expect(w.story).toMatchObject({ chapter: 'a1-breakfast', beat: 0 });
	});

	it('ignores bad goal numbers', () => {
		const w = markGoals(emptyWorld(), 'a1-flat', 0, [-1, 3, 1.5, 9, 1]);
		expect(w.goals).toEqual({});
	});

	it('parses a stored world safely', () => {
		expect(parseWorld(null)).toEqual(emptyWorld());
		const w = parseWorld({
			goals: { 'a1-flat:0': [0, 0, 7], 'nope:0': [1] },
			events: ['a', 3],
			story: { chapter: 'a1-flat', beat: 400, done: ['a1-landing', 'x'] },
			gender: 'nope'
		});
		expect(w.goals).toEqual({ 'a1-flat:0': [0] });
		expect(w.events).toEqual(['a']);
		expect(w.story).toEqual({ chapter: 'a1-flat', beat: 0, done: ['a1-landing'] });
		expect(w.gender).toBeNull();
	});
});

describe('memory', () => {
	it('puts new facts first and drops repeats', () => {
		expect(mergeFacts(['Likes cheese.', 'Name is Sam'], ['name is sam', 'Has a sister'])).toEqual([
			'name is sam',
			'Has a sister',
			'Likes cheese.'
		]);
	});

	it('caps the facts kept', () => {
		expect(mergeFacts([], Array.from({ length: 30 }, (_, i) => `fact ${i}`))).toHaveLength(MAX_FACTS);
	});

	it('moves repeated news to the front', () => {
		expect(pushEvent(['a', 'b'], 'b')).toEqual(['b', 'a']);
	});

	it('parses stored memories safely', () => {
		expect(parseMemories({ sayed: ['Name is Sam', ''], stranger: ['x'], mahmoud: 'no' })).toEqual({
			sayed: ['Name is Sam']
		});
	});
});
