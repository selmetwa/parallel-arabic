/**
 * The walkable street (Phaser 3, arcade physics). Loaded only by the
 * Neighborhood page, through a dynamic import, so Phaser stays out of every
 * other page's bundle.
 */
import Phaser from 'phaser';
import type { Bridge } from './bridge';
import { CHARACTER_IDS, type CharacterId } from './cast';
import { PLACES, placeTiles } from './places';
import type { WalkPlace } from './story/types';
import {
	DIRECTIONS,
	FRAMES,
	LOOKS,
	TILE,
	WALKABLE,
	drawCharacter,
	drawMarker,
	drawTileset,
	type Direction
} from './sprites';

/** Walking speed, in pixels a second (a tile is 16). */
const SPEED = 72;
/** How close (in pixels, centre to centre) counts as next to a neighbor. */
const REACH = 24;
/** Aim to show about this many tiles across, at a whole-number zoom. */
const TILES_ACROSS = 18;

type Keys = Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'e' | 'space' | 'enter', Phaser.Input.Keyboard.Key>;

const CAPTURED = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE'] as const;

export function startWorld(parent: HTMLElement, bridge: Bridge): () => void {
	class World extends Phaser.Scene {
		private player!: Phaser.Physics.Arcade.Sprite;
		private npcs = new Map<CharacterId, Phaser.Physics.Arcade.Sprite>();
		private markers = new Map<CharacterId, Phaser.GameObjects.Image>();
		private keys!: Keys;
		private facing: Direction = 'down';
		private near: CharacterId | null = null;
		private wasPaused = false;

		constructor() {
			super('world');
		}

		create(data: { place?: WalkPlace }) {
			// Textures outlive a restart (a change of map); draw them once.
			if (!this.textures.exists('tiles')) {
				this.textures.addCanvas('tiles', drawTileset());
				for (const id of ['player', ...CHARACTER_IDS] as const) this.addSheet(id);
				this.textures.addCanvas('marker', drawMarker());
			}
			const place = PLACES[data.place ?? bridge.place];
			bridge.place = place.id;
			this.npcs = new Map();
			this.markers = new Map();
			this.near = null;
			this.facing = 'down';
			const tiles = placeTiles(place);

			const map = this.make.tilemap({ data: tiles, tileWidth: TILE, tileHeight: TILE });
			const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
			const layer = map.createLayer(0, tileset, 0, 0)!;
			layer.setCollisionByExclusion(WALKABLE);

			const width = tiles[0].length * TILE;
			const height = tiles.length * TILE;
			this.physics.world.setBounds(0, 0, width, height);

			this.player = this.physics.add.sprite(
				(bridge.entrance ?? place.start).x * TILE + TILE / 2,
				(bridge.entrance ?? place.start).y * TILE + TILE / 2,
				'player',
				'down-0'
			);
			// Collide at the feet, so the head can overlap a wall behind.
			this.player.setSize(10, 6).setOffset(3, 10).setCollideWorldBounds(true);
			this.physics.add.collider(this.player, layer);

			const people = this.physics.add.staticGroup();
			for (const id of Object.keys(place.spots) as CharacterId[]) {
				const spot = place.spots[id]!;
				const npc = people.create(spot.x * TILE + TILE / 2, spot.y * TILE + TILE / 2, id, `${spot.face}-0`) as Phaser.Physics.Arcade.Sprite;
				npc.setSize(12, 8).setOffset(2, 8).refreshBody();
				npc.setDepth(npc.y);
				this.npcs.set(id, npc);

				const marker = this.add.image(npc.x, npc.y - 14, 'marker').setDepth(10_000).setVisible(false);
				this.tweens.add({ targets: marker, y: marker.y - 2, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
				this.markers.set(id, marker);
			}
			this.physics.add.collider(this.player, people);

			for (const dir of DIRECTIONS) {
				if (this.anims.exists(`walk-${dir}`)) continue;
				this.anims.create({
					key: `walk-${dir}`,
					frames: [1, 0, 2, 0].map((n) => ({ key: 'player', frame: `${dir}-${n}` })),
					frameRate: 8,
					repeat: -1
				});
			}

			const camera = this.cameras.main;
			camera.setBounds(0, 0, width, height);
			camera.startFollow(this.player, true, 0.2, 0.2);
			camera.fadeIn(250);
			this.fitZoom();
			const onResize = () => this.fitZoom();
			this.scale.on('resize', onResize);
			this.events.once('shutdown', () => this.scale.off('resize', onResize));

			const kb = this.input.keyboard!;
			const K = Phaser.Input.Keyboard.KeyCodes;
			// Captures are managed by hand (see update), so a paused world lets the
			// conversation panel's buttons have Space and the arrows.
			this.keys = {
				up: kb.addKey(K.UP, false),
				down: kb.addKey(K.DOWN, false),
				left: kb.addKey(K.LEFT, false),
				right: kb.addKey(K.RIGHT, false),
				w: kb.addKey(K.W, false),
				a: kb.addKey(K.A, false),
				s: kb.addKey(K.S, false),
				d: kb.addKey(K.D, false),
				e: kb.addKey(K.E, false),
				space: kb.addKey(K.SPACE, false),
				enter: kb.addKey(K.ENTER, false)
			};
			this.setCaptures(true);

			bridge.interact = () => this.talk();
			bridge.goTo = (next) => {
				if (next === bridge.place) return;
				this.cameras.main.fadeOut(200);
				this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ place: next }));
			};
			bridge.emit('near', null);
			bridge.emit('ready');
		}

		private addSheet(id: 'player' | CharacterId) {
			const texture = this.textures.addCanvas(id, drawCharacter(LOOKS[id]))!;
			DIRECTIONS.forEach((dir, row) => {
				for (let f = 0; f < FRAMES; f++) texture.add(`${dir}-${f}`, 0, f * TILE, row * TILE, TILE, TILE);
			});
		}

		private fitZoom() {
			const { width, height } = this.scale.gameSize;
			const across = Math.floor(width / (TILES_ACROSS * TILE));
			const down = Math.floor(height / (9 * TILE));
			this.cameras.main.setZoom(Math.max(2, Math.min(across, down, 5)));
		}

		private setCaptures(on: boolean) {
			const kb = this.input.keyboard!;
			const K = Phaser.Input.Keyboard.KeyCodes;
			if (on) kb.addCapture(CAPTURED.map((k) => K[k]));
			else kb.removeCapture(CAPTURED.map((k) => K[k]));
		}

		private talk() {
			if (!this.near || bridge.paused) return;
			const npc = this.npcs.get(this.near)!;
			// The neighbor turns to the player, the player to them.
			npc.setFrame(`${faceToward(npc, this.player)}-0`);
			this.facing = faceToward(this.player, npc);
			this.player.anims.stop();
			this.player.setFrame(`${this.facing}-0`);
			bridge.emit('talk', this.near);
		}

		update() {
			const camera = this.cameras.main;
			const lift = bridge.lifted ? -(camera.height * 0.25) / camera.zoom : 0;
			if (camera.followOffset.y !== lift) camera.setFollowOffset(0, lift);
			if (bridge.paused !== this.wasPaused) {
				this.wasPaused = bridge.paused;
				this.setCaptures(!bridge.paused);
				for (const key of Object.values(this.keys)) key.reset();
			}

			for (const [id, npc] of this.npcs) {
				const shown = bridge.visible.has(id);
				if (npc.visible !== shown) {
					npc.setVisible(shown);
					(npc.body as Phaser.Physics.Arcade.StaticBody).enable = shown;
				}
				this.markers.get(id)!.setVisible(shown && bridge.markers.has(id));
			}

			const body = this.player.body as Phaser.Physics.Arcade.Body;
			if (bridge.paused) {
				body.setVelocity(0, 0);
				this.player.anims.stop();
				this.player.setFrame(`${this.facing}-0`);
				return;
			}

			const k = this.keys;
			let x = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
			let y = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);
			if (!x && !y) {
				x = bridge.stick.x;
				y = bridge.stick.y;
			}
			const length = Math.hypot(x, y);
			if (length > 0.15) {
				const scale = Math.min(1, length) / length;
				body.setVelocity(x * scale * SPEED, y * scale * SPEED);
				this.facing = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
				this.player.anims.play(`walk-${this.facing}`, true);
			} else {
				body.setVelocity(0, 0);
				this.player.anims.stop();
				this.player.setFrame(`${this.facing}-0`);
			}
			this.player.setDepth(this.player.y);

			const near = this.nearest();
			if (near !== this.near) {
				this.near = near;
				bridge.emit('near', near);
			}

			const J = Phaser.Input.Keyboard.JustDown;
			if (J(k.e) || J(k.space) || J(k.enter)) this.talk();
		}

		private nearest(): CharacterId | null {
			let best: CharacterId | null = null;
			let bestDistance = REACH;
			for (const [id, npc] of this.npcs) {
				if (!npc.visible) continue;
				const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, npc.x, npc.y);
				if (d < bestDistance) {
					best = id;
					bestDistance = d;
				}
			}
			return best;
		}
	}

	const game = new Phaser.Game({
		type: Phaser.AUTO,
		parent,
		pixelArt: true,
		roundPixels: true,
		backgroundColor: '#2a211b',
		audio: { noAudio: true },
		scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
		physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
		scene: World
	});

	return () => game.destroy(true);
}

function faceToward(from: { x: number; y: number }, to: { x: number; y: number }): Direction {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
	return dy > 0 ? 'down' : 'up';
}
