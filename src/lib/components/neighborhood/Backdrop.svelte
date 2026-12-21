<script lang="ts">
	import type { CharacterId } from '$lib/neighborhood/cast';
	import { BACKDROP, LOOKS, TILE, drawBackdrop, drawCharacter } from '$lib/neighborhood/sprites';
	import type { BackdropPlace } from '$lib/neighborhood/story/types';

	interface Props {
		place: BackdropPlace;
		characterId: CharacterId;
	}

	let { place, characterId }: Props = $props();

	/** The place, with the character in it (their front-facing frame), clear of the dialogue box below. */
	function paint(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d')!;
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(drawBackdrop(place), 0, 0);
		const size = TILE * 2.5;
		ctx.drawImage(drawCharacter(LOOKS[characterId]), 0, 0, TILE, TILE, BACKDROP.width / 2 - size / 2, BACKDROP.height * 0.42 - size, size, size);
	}
</script>

{#key `${place}-${characterId}`}
	<canvas width={BACKDROP.width} height={BACKDROP.height} use:paint aria-hidden="true"></canvas>
{/key}

<style>
	canvas {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		image-rendering: pixelated;
	}
</style>
