<script lang="ts">
	interface Props {
		/** Written to as the thumb moves; each axis -1..1. */
		stick: { x: number; y: number };
	}

	let { stick }: Props = $props();

	const RADIUS = 44;
	let knob = $state({ x: 0, y: 0 });
	let pointer: number | null = null;
	let base: HTMLDivElement;

	function move(e: PointerEvent) {
		if (e.pointerId !== pointer) return;
		const rect = base.getBoundingClientRect();
		let x = e.clientX - (rect.left + rect.width / 2);
		let y = e.clientY - (rect.top + rect.height / 2);
		const length = Math.hypot(x, y);
		if (length > RADIUS) {
			x = (x / length) * RADIUS;
			y = (y / length) * RADIUS;
		}
		knob = { x, y };
		stick.x = x / RADIUS;
		stick.y = y / RADIUS;
	}

	function down(e: PointerEvent) {
		pointer = e.pointerId;
		base.setPointerCapture(e.pointerId);
		move(e);
	}

	function up(e: PointerEvent) {
		if (e.pointerId !== pointer) return;
		pointer = null;
		knob = { x: 0, y: 0 };
		stick.x = 0;
		stick.y = 0;
	}
</script>

<div
	class="base"
	bind:this={base}
	role="presentation"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={up}
>
	<div class="knob" style:transform="translate({knob.x}px, {knob.y}px)"></div>
</div>

<style>
	.base {
		width: 120px;
		height: 120px;
		border-radius: 50%;
		background: rgba(42, 33, 27, 0.55);
		border: 3px solid rgba(242, 234, 219, 0.35);
		display: grid;
		place-items: center;
		touch-action: none;
		user-select: none;
	}
	.knob {
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: rgba(242, 234, 219, 0.8);
		border: 3px solid #8a5a33;
		pointer-events: none;
	}
</style>
