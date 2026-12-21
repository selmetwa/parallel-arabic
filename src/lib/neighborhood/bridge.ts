/**
 * The line between the Svelte page and the Phaser world. The world only draws
 * and moves; the page owns every word on screen. The world says who the player
 * is next to and when they want to talk. The page pauses the world, sets the
 * touch joystick and the "!" markers.
 */
import type { CharacterId } from './cast';
import type { WalkPlace } from './story/types';

export interface WorldEvents {
	/** The neighbor in reach, or null when none is. */
	near: (id: CharacterId | null) => void;
	/** The player pressed E / Space / Enter (or the talk button) next to a neighbor. */
	talk: (id: CharacterId) => void;
	ready: () => void;
}

export function createBridge() {
	const listeners: { [K in keyof WorldEvents]?: Set<WorldEvents[K]> } = {};

	return {
		/** Movement from the touch joystick, each axis -1..1. */
		stick: { x: 0, y: 0 },
		/** While true the world ignores input (a conversation is open). */
		paused: false,
		/** Neighbors who have something for the player. */
		markers: new Set<CharacterId>(),
		/** A dialogue box covers the bottom of the screen: keep the player above it. */
		lifted: false,
		/** Who is standing around on the current map. */
		visible: new Set<CharacterId>(),
		/** The map to show when the world starts. */
		place: 'street' as WalkPlace,
		/** Where the player appears on it (set before each change of map). */
		entrance: null as { x: number; y: number } | null,
		/** Set by the world: start a conversation with whoever is near. */
		interact: () => {},
		/** Set by the world: switch to another map. */
		goTo: (place: WalkPlace) => {
			void place;
		},
		on<K extends keyof WorldEvents>(event: K, fn: WorldEvents[K]) {
			const set = (listeners[event] ??= new Set() as never) as Set<WorldEvents[K]>;
			set.add(fn);
			return () => set.delete(fn);
		},
		emit<K extends keyof WorldEvents>(event: K, ...args: Parameters<WorldEvents[K]>) {
			for (const fn of listeners[event] ?? []) (fn as (...a: unknown[]) => void)(...args);
		}
	};
}

export type Bridge = ReturnType<typeof createBridge>;
