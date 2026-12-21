/**
 * The maps you walk around, one 16×16 tile per character: the Shubra street
 * and the arrivals hall at Cairo Airport. Each says where its people stand.
 * Taxi, flat and classroom are backdrops behind a conversation, not maps
 * (sprites.ts `drawBackdrop`).
 */
import type { CharacterId } from './cast';
import { currentScene, metCharacters, sceneTarget, type WorldState } from './chapters';
import { T } from './sprites';
import type { WalkPlace } from './story/types';

const LEGEND: Record<string, number> = {
	'~': T.roof,
	'#': T.wall,
	'%': T.wallDark,
	W: T.window,
	H: T.shutter,
	B: T.balcony,
	D: T.door,
	A: T.awning,
	K: T.counter,
	'=': T.sidewalk,
	_: T.curb,
	'.': T.road,
	'-': T.roadLine,
	t: T.tree,
	l: T.lamp,
	b: T.bench,
	'[': T.cartLeft,
	']': T.cartRight,
	M: T.domeWall,
	i: T.minaret,
	I: T.minaretTop,
	c: T.crate,
	X: T.hallWall,
	Y: T.hallWindow,
	s: T.hallSign,
	',': T.floor,
	P: T.booth,
	r: T.rope,
	Q: T.belt,
	h: T.chairs,
	G: T.glassDoor,
	p: T.plant,
	U: T.taxiLeft,
	V: T.taxiRight
};

export type Facing = 'down' | 'left' | 'right' | 'up';
export interface Spot {
	x: number;
	y: number;
	face: Facing;
}

export interface Place {
	id: WalkPlace;
	rows: string[];
	/** Where the player appears. */
	start: { x: number; y: number };
	/** Coming back from the street: where the player appears once this chapter is done. */
	returnTo?: { x: number; y: number; after: string };
	spots: Partial<Record<CharacterId, Spot>>;
	/** People who are always there. Everyone else shows up when the story needs them, or once met. */
	residents: CharacterId[];
}

const street: Place = {
	id: 'street',
	// North: your building (door, Am Sayed's bench), an alley, Hagg Mahmoud's
	// shop, the language school. The road. South: Om Hassan's cart, the mosque.
	rows: [
		'~~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~~',
		'#W#B#W#B#W#B#W#=~~%%%%%%%%%~#W#W#B#W#W#~',
		'#B#W#H#W#B#W#B#=~~%H%W%H%W%~#B#W#W#H#B#~',
		'#W#B#W#B#W#H#W#=~~%W%B%W%B%~#W#H#B#W#W#~',
		'#H#W#B#W#H#W#B#=~~AAAAAAAAA~#B#W#W#B#H#~',
		'#W#H#W#D#W#B#W#=~~KKKKKKKKK~#W#B#D#W#W#~',
		'===l==b=====t===c===========l=====t=====',
		'========================================',
		'________________________________________',
		'........................................',
		'..--..--..--..--..--..--..--..--..--..--',
		'........................................',
		'________________________________________',
		'=====t========l=========[]====l===t=====',
		'========================================',
		'~~~~~~~~~~~~~~~=~~~~I~~~~~~~~~~~~~~~~~~~',
		'#W#W#B#W#~~~~~~=~~~~i~~~~~~~~#W#B#W#B#W#',
		'#B#H#W#W#~~MMMMMMMMMMMMMM~~~~#H#W#W#H#W#',
		'#W#W#B#H#~~MMMMMMMMMMMMMM~~~~#W#B#W#W#B#',
		'#H#B#W#W#~~MMMMMMMMMMMMMM~~~~#B#W#H#W#W#',
		'#W#W#H#B#~~~~~~~~~~~~~~~~~~~~#W#W#B#W#H#',
		'~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~'
	],
	start: { x: 7, y: 7 },
	spots: {
		sayed: { x: 5, y: 6, face: 'down' },
		mahmoud: { x: 22, y: 6, face: 'down' },
		hassan: { x: 26, y: 13, face: 'left' },
		passerby: { x: 18, y: 13, face: 'left' },
		salma: { x: 33, y: 6, face: 'down' },
		cousin: { x: 8, y: 6, face: 'down' },
		// The course units' speaking partners, out when it's their turn to practise with you.
		mona: { x: 10, y: 6, face: 'down' },
		hoda: { x: 2, y: 6, face: 'down' },
		adel: { x: 14, y: 6, face: 'down' },
		nadia: { x: 31, y: 6, face: 'down' },
		mariam: { x: 36, y: 6, face: 'down' },
		nour: { x: 10, y: 13, face: 'up' },
		dina: { x: 12, y: 13, face: 'up' },
		amira: { x: 3, y: 13, face: 'up' },
		tamer: { x: 37, y: 13, face: 'up' }
	},
	residents: ['sayed', 'mahmoud', 'hassan']
};

const airport: Place = {
	id: 'airport',
	// Arrivals: in from the gates at the top, passport booths, the baggage
	// belt, then out through the glass doors to the taxi rank on the road.
	rows: [
		'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
		'XYYXYYXYYXYYXsXYYXYYXYYXYYXYYX',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		',,rrrrrrrrr,,,,,,,,,,,,,,,,,,,',
		',,PP,PP,PP,,,,,,p,,,,,,,,,,,,,',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		',,,,,,QQQQQQQQQQQQ,,,,,,,,,,,,',
		',,,,,,QQQQQQQQQQQQ,,,,hhhh,,,,',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		',,,,,,,,,,,,,,,,,,,,,,hhhh,,,,',
		',,p,,,,,,,,,,,,,,,,,,,,,,,,p,,',
		',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
		'XXXXXXXXXXXGGGGXXXXXXXXXXXXXXX',
		'====l=[]======b=========l=====',
		'==============================',
		'______________________________',
		'...UV.........UV.......UV.....',
		'..............................',
		'..--..--..--..--..--..--..--..',
		'..............................'
	],
	// Off the plane, by the gates; once you've left in a taxi, you come back by road.
	start: { x: 15, y: 3 },
	returnTo: { x: 12, y: 16, after: 'a1-taxi' },
	spots: {
		officer: { x: 4, y: 5, face: 'down' },
		// Am Reda, by his taxi at the kerb.
		reda: { x: 16, y: 17, face: 'up' },
		// Hamada, at his juice cart by the doors.
		hamada: { x: 6, y: 16, face: 'up' },
		cousin: { x: 13, y: 12, face: 'up' }
	},
	residents: ['officer']
};

export const PLACES: Record<WalkPlace, Place> = { street, airport };

export function placeTiles(place: Place): number[][] {
	return place.rows.map((row) =>
		[...row].map((ch) => {
			const tile = LEGEND[ch];
			if (tile === undefined) throw new Error(`Unknown map tile "${ch}" in ${place.id}`);
			return tile;
		})
	);
}

/** Where the player appears on this map. */
export function entranceOf(place: Place, world: WorldState): { x: number; y: number } {
	const back = place.returnTo;
	return back && world.story.done.includes(back.after) ? back : place.start;
}

/** Who is standing around on this map right now. */
export function peopleOn(place: Place, world: WorldState): CharacterId[] {
	const target = sceneTarget(world);
	const along = currentScene(world)?.with ?? [];
	const met = new Set(metCharacters(world));
	// Youssef is only around for the big day.
	met.delete('cousin');
	return (Object.keys(place.spots) as CharacterId[]).filter(
		(id) => place.residents.includes(id) || id === target || along.includes(id) || met.has(id)
	);
}
