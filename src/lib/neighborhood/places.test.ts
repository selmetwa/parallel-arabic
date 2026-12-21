import { describe, expect, it } from 'vitest';
import { PLACES, peopleOn, placeTiles, type Place } from './places';
import { CHAPTERS, advance, beatsOf, emptyWorld, markGoals, startChapter } from './chapters';
import { walkedTo } from './story/types';
import { WALKABLE } from './sprites';

function reachable(place: Place) {
	const tiles = placeTiles(place);
	const open = (x: number, y: number) => WALKABLE.includes(tiles[y]?.[x] ?? -1);
	const seen = new Set<string>();
	const queue = [[place.start.x, place.start.y]];
	while (queue.length) {
		const [x, y] = queue.pop()!;
		const k = `${x},${y}`;
		if (seen.has(k) || !open(x, y)) continue;
		seen.add(k);
		queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
	}
	return { tiles, open, seen };
}

describe.each(Object.values(PLACES).map((p) => [p.id, p] as const))('%s map', (_, place) => {
	const { tiles, open, seen } = reachable(place);

	it('is a rectangle', () => {
		for (const row of tiles) expect(row).toHaveLength(tiles[0].length);
	});

	it('starts the player on open ground, and can walk from the return point', () => {
		expect(open(place.start.x, place.start.y)).toBe(true);
		if (place.returnTo) expect(seen.has(`${place.returnTo.x},${place.returnTo.y}`)).toBe(true);
	});

	it('lets the player walk up to everyone who stands there', () => {
		for (const [id, spot] of Object.entries(place.spots)) {
			const beside = [
				[spot!.x + 1, spot!.y],
				[spot!.x - 1, spot!.y],
				[spot!.x, spot!.y + 1],
				[spot!.x, spot!.y - 1]
			];
			expect(beside.some(([x, y]) => seen.has(`${x},${y}`)), id).toBe(true);
		}
	});
});

describe('who is around', () => {
	it('has a spot for every walked-to scene', () => {
		for (const c of CHAPTERS) {
			for (const s of c.scenes) {
				expect(PLACES[s.place].spots[s.characterId], `${c.id} ${s.characterId}`).toBeDefined();
				for (const other of s.with ?? []) expect(PLACES[s.place].spots[other], other).toBeDefined();
			}
			for (const beat of beatsOf(c)) {
				const walk = walkedTo(beat, c);
				if (walk) expect(PLACES[walk.place].spots[walk.characterId], `${c.id} ${walk.characterId}`).toBeDefined();
			}
		}
	});

	it('shows the residents, plus whoever the scene is with', () => {
		expect(peopleOn(PLACES.street, emptyWorld())).toEqual(['sayed', 'mahmoud', 'hassan']);
		let lost = startChapter(emptyWorld(), 'a1-lost');
		const scene = beatsOf(CHAPTERS.find((c) => c.id === 'a1-lost')!).findIndex((b) => b.kind === 'scene');
		for (let i = 0; i < scene; i++) lost = advance(markGoals(lost, 'a1-lost', i, [0]));
		expect(peopleOn(PLACES.street, lost)).toContain('passerby');
		// A unit partner is only out for their own beats.
		expect(peopleOn(PLACES.street, lost)).not.toContain('nour');
		expect(peopleOn(PLACES.airport, emptyWorld())).toEqual(['officer']);
	});
});
