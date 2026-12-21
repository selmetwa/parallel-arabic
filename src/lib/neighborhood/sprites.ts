import type { CharacterId } from './cast';

/**
 * The Neighborhood's 16-bit art, drawn in code onto canvases: a 16×16 tileset
 * and 16×16 character sheets. These are placeholders until hand-made pixel
 * art lands (docs/plans/2026-12-19-neighborhood.md); the map and the scene only
 * know tile numbers and frame names, so swapping in image files changes nothing else.
 *
 * Nothing here draws Arabic. Readable text is HTML over the canvas.
 */

export const TILE = 16;

/** Tile numbers in the tileset, in drawing order. */
export const T = {
	sidewalk: 0,
	road: 1,
	roadLine: 2,
	curb: 3,
	wall: 4,
	window: 5,
	balcony: 6,
	door: 7,
	roof: 8,
	awning: 9,
	counter: 10,
	tree: 11,
	lamp: 12,
	bench: 13,
	cartLeft: 14,
	cartRight: 15,
	domeWall: 16,
	minaret: 17,
	minaretTop: 18,
	wallDark: 19,
	crate: 20,
	shutter: 21,
	floor: 22,
	hallWall: 23,
	hallWindow: 24,
	hallSign: 25,
	booth: 26,
	rope: 27,
	belt: 28,
	chairs: 29,
	glassDoor: 30,
	plant: 31,
	taxiLeft: 32,
	taxiRight: 33
} as const;

/** Tiles the player can walk on; everything else blocks. */
export const WALKABLE: number[] = [T.sidewalk, T.road, T.roadLine, T.curb, T.floor, T.glassDoor];

const TILE_COUNT = Object.keys(T).length;

const C = {
	sand: '#d9b382',
	sandLight: '#e8c999',
	sandDark: '#b98b5a',
	ochre: '#c58f4e',
	shadow: '#8a6440',
	glass: '#2d3b55',
	glassLight: '#4f6688',
	green: '#3f7a5a',
	greenDark: '#2b5640',
	roof: '#a0673d',
	roofDark: '#7c4c2c',
	pave: '#cbb99c',
	paveDark: '#b3a184',
	asphalt: '#4a4a52',
	asphaltDark: '#3d3d44',
	line: '#e8d9a8',
	red: '#c2453a',
	white: '#f2eadb',
	wood: '#8a5a33',
	woodDark: '#5e3b20',
	iron: '#3a3a40',
	leaf: '#4e8a3a',
	leafDark: '#356628',
	trunk: '#6b4a2b',
	blue: '#3d6fb0',
	yellow: '#e6b53c',
	lampGlow: '#ffe7a0',
	stone: '#e6d3ac',
	stoneDark: '#c4ad84',
	tile: '#d8d4cb',
	tileDark: '#bdb8ad',
	steel: '#8d96a3',
	steelDark: '#5d6570',
	sky: '#8fc3e8',
	skyLight: '#bfe0f5',
	navy: '#25324a'
};

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
	ctx.fillStyle = color;
	ctx.fillRect(x, y, w, h);
}

/** Speckle a tile so flat colours read as texture. */
function noise(ctx: Ctx, ox: number, color: string, seed: number, count: number) {
	let s = seed;
	for (let i = 0; i < count; i++) {
		s = (s * 9301 + 49297) % 233280;
		const x = s % TILE;
		s = (s * 9301 + 49297) % 233280;
		const y = s % TILE;
		px(ctx, color, ox + x, y);
	}
}

function wallBase(ctx: Ctx, o: number, base = C.sand, dark = C.sandDark) {
	px(ctx, base, o, 0, TILE, TILE);
	// Plaster courses.
	px(ctx, dark, o, 7, TILE, 1);
	px(ctx, dark, o, 15, TILE, 1);
	noise(ctx, o, C.sandLight, o + 3, 10);
	noise(ctx, o, dark, o + 7, 6);
}

const TILE_DRAWERS: Record<number, (ctx: Ctx, o: number) => void> = {
	[T.sidewalk]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.paveDark, o, 0, TILE, 1);
		px(ctx, C.paveDark, o, 8, TILE, 1);
		px(ctx, C.paveDark, o, 0, 1, 8);
		px(ctx, C.paveDark, o + 8, 8, 1, 8);
		noise(ctx, o, C.paveDark, 11, 5);
	},
	[T.road]: (ctx, o) => {
		px(ctx, C.asphalt, o, 0, TILE, TILE);
		noise(ctx, o, C.asphaltDark, 5, 14);
	},
	[T.roadLine]: (ctx, o) => {
		px(ctx, C.asphalt, o, 0, TILE, TILE);
		noise(ctx, o, C.asphaltDark, 9, 12);
		px(ctx, C.line, o + 2, 7, 10, 2);
	},
	[T.curb]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, 12);
		noise(ctx, o, C.paveDark, 13, 4);
		px(ctx, C.white, o, 12, TILE, 2);
		px(ctx, C.iron, o, 12, 4, 2);
		px(ctx, C.iron, o + 8, 12, 4, 2);
		px(ctx, C.asphaltDark, o, 14, TILE, 2);
	},
	[T.wall]: (ctx, o) => wallBase(ctx, o),
	[T.wallDark]: (ctx, o) => wallBase(ctx, o, C.ochre, C.shadow),
	[T.window]: (ctx, o) => {
		wallBase(ctx, o);
		px(ctx, C.sandDark, o + 3, 2, 10, 12);
		px(ctx, C.glass, o + 4, 3, 8, 10);
		px(ctx, C.glassLight, o + 5, 4, 2, 3);
		// Open green shutters.
		px(ctx, C.green, o + 1, 3, 3, 10);
		px(ctx, C.green, o + 12, 3, 3, 10);
		px(ctx, C.greenDark, o + 2, 4, 1, 8);
		px(ctx, C.greenDark, o + 13, 4, 1, 8);
	},
	[T.shutter]: (ctx, o) => {
		wallBase(ctx, o);
		px(ctx, C.sandDark, o + 3, 2, 10, 12);
		px(ctx, C.green, o + 4, 3, 8, 10);
		for (let y = 4; y < 13; y += 2) px(ctx, C.greenDark, o + 4, y, 8, 1);
	},
	[T.balcony]: (ctx, o) => {
		wallBase(ctx, o);
		px(ctx, C.glass, o + 4, 1, 8, 8);
		px(ctx, C.glassLight, o + 5, 2, 2, 2);
		// Laundry line.
		px(ctx, C.white, o + 5, 4, 2, 3);
		px(ctx, C.red, o + 9, 4, 2, 3);
		// Iron railing on a ledge.
		px(ctx, C.shadow, o, 9, TILE, 2);
		px(ctx, C.iron, o, 11, TILE, 1);
		for (let x = 1; x < TILE; x += 3) px(ctx, C.iron, o + x, 11, 1, 4);
		px(ctx, C.iron, o, 15, TILE, 1);
	},
	[T.door]: (ctx, o) => {
		wallBase(ctx, o);
		px(ctx, C.stoneDark, o + 2, 1, 12, 15);
		px(ctx, C.woodDark, o + 3, 2, 10, 14);
		px(ctx, C.wood, o + 4, 3, 3, 12);
		px(ctx, C.wood, o + 9, 3, 3, 12);
		// Arched fanlight.
		px(ctx, C.glass, o + 5, 2, 6, 2);
		px(ctx, C.yellow, o + 7, 9, 1, 2);
	},
	[T.roof]: (ctx, o) => {
		px(ctx, C.roof, o, 0, TILE, TILE);
		for (let y = 3; y < TILE; y += 4) px(ctx, C.roofDark, o, y, TILE, 1);
		// Satellite dish now and then.
		px(ctx, C.white, o + 10, 5, 4, 3);
		px(ctx, C.iron, o + 11, 8, 1, 2);
		px(ctx, C.roofDark, o, 15, TILE, 1);
	},
	[T.awning]: (ctx, o) => {
		wallBase(ctx, o);
		for (let x = 0; x < TILE; x += 4) {
			px(ctx, C.red, o + x, 2, 2, 10);
			px(ctx, C.white, o + x + 2, 2, 2, 10);
		}
		// Scalloped edge.
		for (let x = 0; x < TILE; x += 4) px(ctx, C.red, o + x + 1, 12, 2, 2);
		px(ctx, C.shadow, o, 14, TILE, 2);
	},
	[T.counter]: (ctx, o) => {
		px(ctx, C.shadow, o, 0, TILE, TILE);
		// Shelves of goods behind.
		px(ctx, C.wood, o, 2, TILE, 1);
		px(ctx, C.wood, o, 6, TILE, 1);
		const goods = [C.yellow, C.blue, C.red, C.white, C.leaf];
		for (let x = 1, i = 0; x < 15; x += 3, i++) {
			px(ctx, goods[i % goods.length], o + x, 0, 2, 2);
			px(ctx, goods[(i + 2) % goods.length], o + x, 4, 2, 2);
		}
		// Counter top with eggs and bread.
		px(ctx, C.woodDark, o, 9, TILE, 7);
		px(ctx, C.wood, o, 9, TILE, 2);
		px(ctx, C.white, o + 2, 7, 2, 2);
		px(ctx, C.white, o + 4, 7, 2, 2);
		px(ctx, C.ochre, o + 9, 7, 5, 2);
	},
	[T.tree]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.trunk, o + 7, 8, 2, 8);
		px(ctx, C.leafDark, o + 2, 1, 12, 8);
		px(ctx, C.leaf, o + 3, 0, 10, 7);
		px(ctx, C.leafDark, o + 5, 3, 2, 2);
		px(ctx, C.leafDark, o + 9, 2, 2, 2);
		px(ctx, C.paveDark, o + 5, 15, 6, 1);
	},
	[T.lamp]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		noise(ctx, o, C.paveDark, 17, 4);
		px(ctx, C.iron, o + 7, 3, 2, 13);
		px(ctx, C.iron, o + 5, 1, 6, 2);
		px(ctx, C.lampGlow, o + 6, 3, 4, 2);
		px(ctx, C.iron, o + 5, 15, 6, 1);
	},
	[T.bench]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.woodDark, o + 1, 4, 14, 2);
		px(ctx, C.wood, o + 1, 8, 14, 3);
		px(ctx, C.woodDark, o + 2, 11, 2, 4);
		px(ctx, C.woodDark, o + 12, 11, 2, 4);
		// A glass of tea and a radio.
		px(ctx, C.ochre, o + 3, 6, 2, 2);
		px(ctx, C.iron, o + 10, 6, 4, 2);
	},
	[T.cartLeft]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.blue, o + 1, 5, 15, 8);
		px(ctx, C.yellow, o + 1, 5, 15, 2);
		px(ctx, C.white, o + 3, 8, 4, 3);
		// The big ful pot.
		px(ctx, C.iron, o + 8, 1, 7, 4);
		px(ctx, C.stoneDark, o + 9, 0, 5, 1);
		px(ctx, C.iron, o + 3, 13, 3, 3);
	},
	[T.cartRight]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.blue, o, 5, 14, 8);
		px(ctx, C.yellow, o, 5, 14, 2);
		// Taameya on a tray.
		px(ctx, C.shadow, o + 2, 3, 8, 2);
		px(ctx, C.leafDark, o + 3, 2, 2, 1);
		px(ctx, C.leafDark, o + 6, 2, 2, 1);
		px(ctx, C.iron, o + 13, 0, 1, 5);
		px(ctx, C.iron, o + 9, 13, 3, 3);
	},
	[T.domeWall]: (ctx, o) => {
		wallBase(ctx, o, C.stone, C.stoneDark);
		px(ctx, C.green, o + 5, 3, 6, 10);
		px(ctx, C.greenDark, o + 6, 4, 4, 9);
		px(ctx, C.stone, o + 7, 2, 2, 1);
	},
	[T.minaret]: (ctx, o) => {
		px(ctx, C.roof, o, 0, TILE, TILE);
		px(ctx, C.stone, o + 5, 0, 6, TILE);
		px(ctx, C.stoneDark, o + 5, 0, 1, TILE);
		px(ctx, C.stoneDark, o + 4, 6, 8, 2);
		px(ctx, C.glass, o + 7, 10, 2, 3);
	},
	[T.minaretTop]: (ctx, o) => {
		px(ctx, C.roof, o, 0, TILE, TILE);
		px(ctx, C.stone, o + 6, 4, 4, 12);
		px(ctx, C.green, o + 6, 2, 4, 3);
		px(ctx, C.yellow, o + 7, 0, 2, 2);
		px(ctx, C.stoneDark, o + 6, 9, 4, 1);
	},
	[T.floor]: (ctx, o) => {
		px(ctx, C.tile, o, 0, TILE, TILE);
		px(ctx, C.tileDark, o, 0, TILE, 1);
		px(ctx, C.tileDark, o, 0, 1, TILE);
		px(ctx, '#e8e5de', o + 3, 3, 3, 1);
	},
	[T.hallWall]: (ctx, o) => {
		px(ctx, C.steelDark, o, 0, TILE, TILE);
		px(ctx, C.steel, o, 2, TILE, 10);
		px(ctx, C.steelDark, o, 7, TILE, 1);
	},
	[T.hallWindow]: (ctx, o) => {
		px(ctx, C.steelDark, o, 0, TILE, TILE);
		px(ctx, C.sky, o + 1, 1, 14, 13);
		px(ctx, C.skyLight, o + 2, 2, 4, 3);
		// A plane far off.
		px(ctx, C.white, o + 9, 6, 4, 1);
		px(ctx, C.white, o + 10, 5, 1, 3);
	},
	[T.hallSign]: (ctx, o) => {
		px(ctx, C.steelDark, o, 0, TILE, TILE);
		px(ctx, C.yellow, o + 1, 3, 14, 9);
		// An arrow and a suitcase: "Arrivals / baggage".
		px(ctx, C.navy, o + 3, 7, 5, 1);
		px(ctx, C.navy, o + 6, 6, 1, 3);
		px(ctx, C.navy, o + 10, 6, 3, 4);
		px(ctx, C.navy, o + 11, 5, 1, 1);
	},
	[T.booth]: (ctx, o) => {
		px(ctx, C.tile, o, 0, TILE, TILE);
		px(ctx, C.navy, o, 4, TILE, 12);
		px(ctx, C.steel, o, 4, TILE, 2);
		px(ctx, C.skyLight, o + 2, 0, 12, 4);
		px(ctx, C.white, o + 6, 8, 4, 3);
	},
	[T.rope]: (ctx, o) => {
		px(ctx, C.tile, o, 0, TILE, TILE);
		px(ctx, C.steel, o + 1, 6, 2, 10);
		px(ctx, C.red, o, 8, TILE, 2);
	},
	[T.belt]: (ctx, o) => {
		px(ctx, C.steelDark, o, 0, TILE, TILE);
		px(ctx, C.iron, o, 2, TILE, 12);
		for (let x = 0; x < TILE; x += 4) px(ctx, C.steelDark, o + x, 2, 1, 12);
		// Suitcases going round.
		px(ctx, C.red, o + 2, 4, 5, 4);
		px(ctx, C.blue, o + 9, 8, 5, 4);
	},
	[T.chairs]: (ctx, o) => {
		px(ctx, C.tile, o, 0, TILE, TILE);
		px(ctx, C.steelDark, o, 12, TILE, 2);
		px(ctx, C.blue, o + 1, 4, 6, 8);
		px(ctx, C.blue, o + 9, 4, 6, 8);
		px(ctx, C.navy, o + 1, 8, 6, 2);
		px(ctx, C.navy, o + 9, 8, 6, 2);
	},
	[T.glassDoor]: (ctx, o) => {
		px(ctx, C.steelDark, o, 0, TILE, TILE);
		px(ctx, C.skyLight, o + 1, 1, 14, 15);
		px(ctx, C.steelDark, o + 7, 1, 2, 15);
		px(ctx, C.leaf, o + 2, 11, 3, 4);
	},
	// A Cairo taxi, white with a black-and-white chequered stripe, two tiles long.
	[T.taxiLeft]: (ctx, o) => {
		px(ctx, C.asphalt, o, 0, TILE, TILE);
		px(ctx, C.white, o + 1, 3, 15, 10);
		px(ctx, C.glass, o + 5, 4, 5, 3);
		for (let x = 1; x < 16; x += 2) px(ctx, '#1a1a1f', o + x, (x >> 1) % 2 ? 9 : 10, 1, 1);
		px(ctx, C.yellow, o + 1, 6, 1, 2);
		px(ctx, '#1a1a1f', o + 3, 12, 4, 3);
	},
	[T.taxiRight]: (ctx, o) => {
		px(ctx, C.asphalt, o, 0, TILE, TILE);
		px(ctx, C.white, o, 3, 15, 10);
		px(ctx, C.glass, o + 3, 4, 6, 3);
		for (let x = 0; x < 15; x += 2) px(ctx, '#1a1a1f', o + x, (x >> 1) % 2 ? 10 : 9, 1, 1);
		px(ctx, C.red, o + 14, 6, 1, 2);
		px(ctx, '#1a1a1f', o + 9, 12, 4, 3);
		// The taxi sign on the roof.
		px(ctx, C.yellow, o + 1, 1, 4, 2);
	},
	[T.plant]: (ctx, o) => {
		px(ctx, C.tile, o, 0, TILE, TILE);
		px(ctx, C.leafDark, o + 3, 1, 10, 9);
		px(ctx, C.leaf, o + 4, 0, 8, 7);
		px(ctx, C.wood, o + 5, 10, 6, 5);
		px(ctx, C.woodDark, o + 5, 10, 6, 1);
	},
	[T.crate]: (ctx, o) => {
		px(ctx, C.pave, o, 0, TILE, TILE);
		px(ctx, C.wood, o + 1, 4, 14, 11);
		px(ctx, C.woodDark, o + 1, 4, 14, 1);
		px(ctx, C.woodDark, o + 1, 9, 14, 1);
		// Tomatoes and oranges.
		for (let x = 2; x < 14; x += 3) {
			px(ctx, C.red, o + x, 2, 2, 2);
			px(ctx, C.yellow, o + x + 1, 6, 2, 2);
		}
	}
};

export function drawTileset(): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = TILE * TILE_COUNT;
	canvas.height = TILE;
	const ctx = canvas.getContext('2d')!;
	for (let i = 0; i < TILE_COUNT; i++) TILE_DRAWERS[i]?.(ctx, i * TILE);
	return canvas;
}

/** How a character looks. */
export interface Look {
	skin: string;
	/** Hair, or a headscarf / cap colour. */
	head: string;
	/** Long galabeya or a shirt. */
	body: string;
	legs: string;
	/** A headscarf that covers the hair and frames the face. */
	scarf?: boolean;
	/** A white cap (taqiyah). */
	cap?: boolean;
	/** A long robe to the ankles. */
	robe?: boolean;
	beard?: string;
}

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const;
export type Direction = (typeof DIRECTIONS)[number];
/** Frames per direction: standing, then two steps. */
export const FRAMES = 3;

/**
 * One character's sheet: a row per direction, columns standing / step / step.
 * Frame names are `${direction}-${n}`.
 */
export function drawCharacter(look: Look): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = TILE * FRAMES;
	canvas.height = TILE * DIRECTIONS.length;
	const ctx = canvas.getContext('2d')!;
	DIRECTIONS.forEach((dir, row) => {
		for (let f = 0; f < FRAMES; f++) drawPerson(ctx, look, dir, f, f * TILE, row * TILE);
	});
	return canvas;
}

function drawPerson(ctx: Ctx, look: Look, dir: Direction, frame: number, ox: number, oy: number) {
	const p = (c: string, x: number, y: number, w = 1, h = 1) => px(ctx, c, ox + x, oy + y, w, h);
	const outline = '#2a1f1a';
	const bob = frame === 0 ? 0 : 1;
	// Shadow.
	p('rgba(0,0,0,0.25)', 4, 14, 8, 2);
	// Legs: steps swing one foot forward.
	const legL = frame === 1 ? -1 : 0;
	const legR = frame === 2 ? -1 : 0;
	if (look.robe) {
		p(look.body, 4, 9, 8, 5);
		p(outline, 5, 14 + legL, 2, 1);
		p(outline, 9, 14 + legR, 2, 1);
	} else {
		p(look.legs, 5, 11, 2, 3 + legL);
		p(look.legs, 9, 11, 2, 3 + legR);
		p(outline, 5, 14 + legL, 2, 1);
		p(outline, 9, 14 + legR, 2, 1);
	}
	// Body.
	p(look.body, 4, 7 - bob + 1, 8, 4);
	p(outline, 4, 11, 8, 0);
	// Arms swing opposite the legs.
	if (dir === 'left' || dir === 'right') {
		const armX = dir === 'left' ? 7 : 8;
		p(look.skin, armX, 9 + (frame === 1 ? 1 : 0), 1, 2);
	} else {
		p(look.body, 3, 8, 1, 3);
		p(look.body, 12, 8, 1, 3);
		p(look.skin, 3, 11 + (frame === 1 ? -1 : 0), 1, 1);
		p(look.skin, 12, 11 + (frame === 2 ? -1 : 0), 1, 1);
	}
	// Head.
	const hy = 1 - (frame === 0 ? 0 : 0);
	p(look.skin, 5, hy + 1, 6, 6);
	p(outline, 5, hy + 7, 6, 0);
	if (look.scarf) {
		// Scarf around the face, down to the shoulders.
		p(look.head, 4, hy, 8, 3);
		p(look.head, 4, hy, 1, 8);
		p(look.head, 11, hy, 1, 8);
		if (dir === 'up') p(look.head, 4, hy, 8, 8);
		if (dir === 'left') p(look.head, 8, hy, 4, 8);
		if (dir === 'right') p(look.head, 4, hy, 4, 8);
	} else {
		p(look.head, 5, hy, 6, 2);
		if (dir === 'up') p(look.head, 5, hy, 6, 5);
		if (dir === 'left') p(look.head, 9, hy, 2, 4);
		if (dir === 'right') p(look.head, 5, hy, 2, 4);
		if (look.cap) p('#f2eadb', 5, hy - 1, 6, 2);
	}
	// Face.
	if (dir === 'down') {
		p(outline, 6, hy + 3, 1, 1);
		p(outline, 9, hy + 3, 1, 1);
		if (look.beard) p(look.beard, 6, hy + 5, 4, 2);
	} else if (dir === 'left') {
		p(outline, 6, hy + 3, 1, 1);
		if (look.beard) p(look.beard, 5, hy + 5, 3, 2);
	} else if (dir === 'right') {
		p(outline, 9, hy + 3, 1, 1);
		if (look.beard) p(look.beard, 8, hy + 5, 3, 2);
	}
}

/** A small "!" over a neighbor who has an errand for the player. */
export function drawMarker(): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = 8;
	canvas.height = 10;
	const ctx = canvas.getContext('2d')!;
	px(ctx, '#2a1f1a', 1, 0, 6, 10);
	px(ctx, C.yellow, 2, 1, 4, 8);
	px(ctx, '#2a1f1a', 3, 2, 2, 4);
	px(ctx, '#2a1f1a', 3, 7, 2, 1);
	return canvas;
}

export const LOOKS: Record<'player' | CharacterId, Look> = {
	player: { skin: '#e0b48a', head: '#3b2a1e', body: '#3d6fb0', legs: '#2d3b55' },
	sayed: {
		skin: '#a8714a',
		head: '#f2eadb',
		body: '#7a6a58',
		legs: '#7a6a58',
		robe: true,
		cap: true,
		beard: '#d8d0c4'
	},
	mahmoud: { skin: '#c48a5c', head: '#2a1f1a', body: '#f2eadb', legs: '#4a4a52', beard: '#3a2a20' },
	hassan: { skin: '#b97f55', head: '#7a2e3a', body: '#2b2b33', legs: '#2b2b33', scarf: true, robe: true },
	officer: { skin: '#b98258', head: '#1f1f26', body: '#f2eadb', legs: '#25324a', cap: false, beard: '#2a1f1a' },
	reda: { skin: '#a8714a', head: '#4a4a52', body: '#6b4a2b', legs: '#3a3a40', beard: '#8a8a8a' },
	passerby: { skin: '#c48a5c', head: '#1f1a17', body: '#c2453a', legs: '#2d3b55' },
	salma: { skin: '#d9a57a', head: '#3f7a5a', body: '#e6b53c', legs: '#25324a', scarf: true },
	cousin: { skin: '#c99266', head: '#2a1f1a', body: '#3d6fb0', legs: '#4a4a52', beard: '#2a1f1a' },
	mona: { skin: '#d4a074', head: '#6b3f6e', body: '#7fb3c9', legs: '#2d3b55', scarf: true },
	hoda: { skin: '#c48f62', head: '#3a3a40', body: '#6b4a2b', legs: '#3a2e25', scarf: true, robe: true },
	hamada: { skin: '#a8714a', head: '#1f1a17', body: '#e6b53c', legs: '#3a3a40' },
	nadia: { skin: '#d9a57a', head: '#c2453a', body: '#2b2b33', legs: '#2b2b33', scarf: true },
	tamer: { skin: '#c99266', head: '#1f1a17', body: '#3f7a5a', legs: '#25324a' },
	nour: { skin: '#d4a074', head: '#1f1a17', body: '#e07a9a', legs: '#2d3b55' },
	amira: { skin: '#c48a5c', head: '#d98c2b', body: '#5d4a8a', legs: '#2b2b33', scarf: true },
	adel: { skin: '#b98258', head: '#8a8a8a', body: '#4a4a52', legs: '#2b2b33', beard: '#8a8a8a' },
	mariam: { skin: '#d9a57a', head: '#3d6fb0', body: '#f2eadb', legs: '#25324a', scarf: true },
	dina: { skin: '#c99266', head: '#4a2a1a', body: '#9fdc8c', legs: '#3a3a40' }
};

/**
 * A scene's backdrop, for places you don't walk around: inside the taxi, the
 * flat, the classroom. 160×90, shown scaled up behind the conversation.
 */
export const BACKDROP = { width: 160, height: 90 };

export function drawBackdrop(place: 'taxi' | 'flat' | 'classroom'): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = BACKDROP.width;
	canvas.height = BACKDROP.height;
	const ctx = canvas.getContext('2d')!;
	const p = (c: string, x: number, y: number, w = 1, h = 1) => px(ctx, c, x, y, w, h);
	if (place === 'taxi') {
		// Through the windscreen: the Nile, the Cairo Tower, the bridge.
		p(C.skyLight, 0, 0, 160, 40);
		p(C.sky, 0, 25, 160, 15);
		p('#c9a26b', 0, 38, 160, 6);
		p('#4f86b0', 0, 44, 160, 10);
		p(C.stone, 100, 8, 4, 30);
		p(C.stoneDark, 98, 6, 8, 3);
		p(C.green, 101, 3, 2, 3);
		for (let x = 10; x < 160; x += 22) p(C.sandDark, x, 30, 12, 8);
		// Dashboard, wheel, beads on the mirror.
		p('#1a1a1f', 0, 54, 160, 36);
		p(C.iron, 0, 54, 160, 3);
		p(C.woodDark, 20, 60, 34, 34);
		p('#1a1a1f', 26, 66, 22, 22);
		p(C.iron, 77, 0, 6, 4);
		p(C.blue, 79, 4, 2, 10);
		p(C.yellow, 79, 14, 2, 2);
		p(C.white, 120, 62, 24, 8);
	} else if (place === 'flat') {
		p(C.sandLight, 0, 0, 160, 62);
		p(C.sandDark, 0, 60, 160, 2);
		p(C.wood, 0, 62, 160, 28);
		for (let x = 0; x < 160; x += 16) p(C.woodDark, x, 62, 1, 28);
		// Window onto the street, with shutters.
		p(C.green, 14, 10, 8, 34);
		p(C.green, 50, 10, 8, 34);
		p(C.sky, 22, 10, 28, 34);
		p(C.sand, 22, 30, 28, 14);
		// Sofa, a lamp, a door to the kitchen.
		p(C.red, 70, 44, 44, 18);
		p('#9b352c', 70, 40, 44, 6);
		p(C.iron, 126, 20, 2, 42);
		p(C.lampGlow, 122, 14, 10, 7);
		p(C.woodDark, 138, 16, 18, 46);
		p(C.yellow, 152, 40, 2, 3);
	} else {
		p('#e8e1d0', 0, 0, 160, 62);
		p(C.tileDark, 0, 60, 160, 30);
		// Whiteboard with Arabic letters as shapes, a map, desks.
		p(C.white, 30, 8, 70, 34);
		p(C.steel, 30, 42, 70, 2);
		p(C.blue, 38, 16, 14, 2);
		p(C.blue, 58, 22, 20, 2);
		p(C.red, 44, 30, 26, 2);
		p(C.leaf, 112, 10, 30, 22);
		p(C.sand, 118, 14, 10, 12);
		for (let x = 10; x < 160; x += 40) {
			p(C.wood, x, 66, 30, 6);
			p(C.woodDark, x + 2, 72, 3, 14);
			p(C.woodDark, x + 25, 72, 3, 14);
		}
	}
	return canvas;
}
