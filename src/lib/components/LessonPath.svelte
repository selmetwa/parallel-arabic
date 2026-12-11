<script lang="ts" module>
	/**
	 * A winding learning path: lesson stops on a sine wave, a trail inked up to the
	 * learner's place, and a goal at the end. Colours come from the parent's
	 * --accent / --deep.
	 */
	export type PathStop = {
		id: string;
		title: string;
		/** active: the learner's next stop. open: playable, not next. */
		status: 'completed' | 'active' | 'open' | 'locked';
		/** Small line above the title in the tooltip, e.g. "Lesson 3". */
		label: string;
		note?: string;
		/** Stops sharing a group get one divider pill above the first of them. */
		group?: string;
		/** Shown after the label, and before the title on mobile, e.g. 📖 Grammar. */
		badge?: { icon: string; label: string };
		/** Shown in the disc instead of the stop's number. */
		face?: string;
	};
</script>

<script lang="ts">
	interface Props {
		stops: PathStop[];
		onSelect: (index: number) => void;
		goalIcon?: string;
		goalLabel?: string;
	}

	let { stops, onSelect, goalIcon = '🏆', goalLabel = 'Fluency' }: Props = $props();

	const STEP_HEIGHT = 140;
	const AMPLITUDE = 100;
	const xAt = (i: number) => Math.sin(i * 0.8) * AMPLITUDE;

	let positions = $derived(stops.map((s, i) => ({ ...s, x: xAt(i), y: i * STEP_HEIGHT })));

	// The "you are here" stop: its incoming trail gets the flowing dots.
	let activeIndex = $derived(stops.findIndex((s) => s.status === 'active'));

	let goal = $derived(
		positions.length ? { x: xAt(positions.length), y: positions[positions.length - 1].y + STEP_HEIGHT } : { x: 0, y: 0 }
	);

	// The trail as one cubic segment per gap, so each can show progress.
	let segments = $derived.by(() => {
		const segs: { d: string; done: boolean; next: boolean }[] = [];
		const curve = (a: { x: number; y: number }, b: { x: number; y: number }) =>
			`M ${a.x} ${a.y} C ${a.x} ${a.y + STEP_HEIGHT * 0.5}, ${b.x} ${b.y - STEP_HEIGHT * 0.5}, ${b.x} ${b.y}`;
		positions.forEach((cur, i) => {
			const next = positions[i + 1] ?? goal;
			segs.push({ d: curve(cur, next), done: cur.status === 'completed', next: i + 1 === activeIndex });
		});
		return segs;
	});
</script>

<div class="relative mx-auto mt-12 w-full max-w-xs sm:max-w-sm" style="height: {goal.y + 170}px;">
	<svg
		class="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 overflow-visible"
		width="400"
		height={goal.y + 170}
		viewBox="-200 0 400 {goal.y + 170}"
		style="z-index: 0;"
	>
		<!-- Base groove under the whole trail -->
		{#each segments as seg (seg.d)}
			<path d={seg.d} class="trail trail--groove" />
		{/each}
		<!-- Progress: inked where done, flowing dots into the next stop, faint ahead -->
		{#each segments as seg (seg.d)}
			{#if seg.done}
				<path d={seg.d} class="trail trail--done" />
			{:else if seg.next}
				<path d={seg.d} class="trail trail--next trail-flow" />
			{:else}
				<path d={seg.d} class="trail trail--ahead" />
			{/if}
		{/each}
	</svg>

	{#each positions as stop, i (stop.id)}
		<div
			class="absolute left-1/2 z-10 flex w-24 -translate-x-1/2 flex-col items-center justify-center"
			style="transform: translate(calc(-50% + {stop.x}px), {stop.y}px);"
		>
			<div class="rise stop flex flex-col items-center" style="animation-delay: {Math.min(i, 12) * 55}ms;">
				{#if stop.group && (i === 0 || positions[i - 1].group !== stop.group)}
					<div class="module">
						<span class="module-pill">{stop.group}</span>
					</div>
				{/if}

				<!-- Desktop tooltip: always shown for the active stop, on hover otherwise -->
				<div class="tip {stop.x > 0 ? 'tip--left' : 'tip--right'}" class:tip--shown={stop.status === 'active'}>
					<span class="tip-num">{stop.label}{#if stop.badge} · {stop.badge.icon} {stop.badge.label}{/if}</span>
					<h3 class="tip-title">{stop.title}</h3>
					{#if stop.note}<p class="tip-note">{stop.note}</p>{/if}
				</div>

				<div class="relative">
					<button
						class="node"
						class:is-done={stop.status === 'completed'}
						class:is-active={stop.status === 'active'}
						class:is-locked={stop.status === 'locked'}
						onclick={() => onSelect(i)}
						aria-label={stop.title}
					>
						{#if stop.status === 'completed'}
							<svg class="node-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								<path d="M5 13l4 4L19 7" />
							</svg>
						{:else if stop.status === 'locked'}
							<svg class="node-lock" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
								<path d="M12 1a5 5 0 00-5 5v3H6a2 2 0 00-2 2v9a2 2 0 002 2h12a2 2 0 002-2v-9a2 2 0 00-2-2h-1V6a5 5 0 00-5-5zm3 8H9V6a3 3 0 016 0v3z" />
							</svg>
						{:else if stop.face}
							<span class="node-face" dir="rtl">{stop.face}</span>
						{:else}
							<span class="node-num">{i + 1}</span>
						{/if}
					</button>
					<!-- Mobile-only label below -->
					<div class="tip-mobile">
						<span>{#if stop.badge}<span aria-label={stop.badge.label}>{stop.badge.icon} </span>{/if}{stop.title}</span>
					</div>
				</div>
			</div>
		</div>
	{/each}

	<!-- Goal -->
	<div
		class="absolute left-1/2 z-10 flex w-28 -translate-x-1/2 flex-col items-center justify-center"
		style="transform: translate(calc(-50% + {goal.x}px), {goal.y}px);"
	>
		<div class="goal" aria-hidden="true">{goalIcon}</div>
		<span class="goal-pill">{goalLabel}</span>
	</div>
</div>

<style>
	/* Trail */
	.trail {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.trail--groove {
		stroke: var(--tile4);
		stroke-width: 18;
	}
	.trail--done {
		stroke: var(--accent);
		stroke-width: 10;
	}
	.trail--next {
		stroke: var(--accent);
		stroke-width: 7;
		stroke-dasharray: 1 20;
	}
	.trail--ahead {
		stroke: var(--tile6);
		stroke-width: 6;
		stroke-dasharray: 1 20;
	}

	/* Module divider */
	.module {
		position: absolute;
		top: -3.4rem;
		display: flex;
		width: 16rem;
		justify-content: center;
	}
	.module-pill {
		white-space: nowrap;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--text2);
		background: var(--tile3);
		border: 2px solid var(--tile5);
		border-radius: 100px;
		padding: 0.2rem 0.75rem;
	}

	/* Nodes: pressable discs with a solid bottom edge */
	.node {
		position: relative;
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		border-radius: 50%;
		cursor: pointer;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		color: var(--text1);
		box-shadow: 0 6px 0 var(--tile5);
		transition:
			transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 0.18s ease,
			border-color 0.18s ease;
	}
	@media (min-width: 640px) {
		.node {
			width: 6rem;
			height: 6rem;
		}
	}
	.node:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 4px;
	}
	.node.is-done,
	.node.is-active {
		background: var(--accent);
		border-color: var(--deep);
		color: #fff;
		box-shadow: 0 6px 0 var(--deep);
	}
	.node.is-done:hover,
	.node.is-active:hover {
		transform: translateY(-3px);
		box-shadow: 0 9px 0 var(--deep);
	}
	.node.is-done:active,
	.node.is-active:active {
		transform: translateY(4px);
		box-shadow: 0 1px 0 var(--deep);
	}
	/* "You are here": a ring and a gentle pulse */
	.node.is-active {
		outline: 4px solid color-mix(in srgb, var(--accent) 35%, transparent);
		outline-offset: 4px;
		animation: pulse 2.4s ease-in-out infinite;
	}
	.node.is-locked {
		background: var(--tile4);
		color: var(--text2);
	}
	.node-icon {
		width: 2.4rem;
		height: 2.4rem;
	}
	.node-lock {
		width: 1.75rem;
		height: 1.75rem;
		opacity: 0.7;
	}
	.node-num {
		font-size: 1.9rem;
		font-weight: 700;
	}
	.node-face {
		font-size: 2.2rem;
		font-weight: 600;
		line-height: 1;
	}

	/* Tooltips */
	.tip {
		position: absolute;
		top: 50%;
		z-index: 20;
		display: none;
		width: 12rem;
		transform: translateY(-50%);
		padding: 0.75rem 0.85rem;
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		box-shadow: 0 4px 0 var(--tile5);
		opacity: 0;
		transition: opacity 0.2s ease;
	}
	@media (min-width: 640px) {
		.tip {
			display: block;
		}
	}
	.stop:hover .tip,
	.stop:focus-within .tip,
	.tip--shown {
		opacity: 1;
	}
	.tip--shown {
		border-color: var(--accent);
		box-shadow: 0 4px 0 var(--deep);
	}
	.tip--left {
		right: 100%;
		margin-right: 1.25rem;
	}
	.tip--right {
		left: 100%;
		margin-left: 1.25rem;
	}
	.tip-num {
		font-size: 0.68rem;
		font-weight: 600;
		color: var(--text2);
	}
	.tip-title {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--text1);
	}
	/* Two lines at most, so a card never reaches the next step's (140px apart). */
	.tip-note {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		margin-top: 0.25rem;
		font-size: 0.72rem;
		line-height: 1.4;
		color: var(--text2);
	}
	.tip-mobile {
		position: absolute;
		top: 100%;
		left: 50%;
		z-index: 30;
		/* Wide enough that even the longest title takes two lines, which
		   keeps the label clear of the next step 140px below. */
		width: 10.5rem;
		margin-top: 0.9rem;
		transform: translateX(-50%);
		padding: 0.35rem 0.5rem;
		text-align: center;
		border-radius: 0.75rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	/* Whole titles, wrapped small, rather than one truncated line. */
	.tip-mobile > span {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font-size: 0.66rem;
		line-height: 1.25;
		font-weight: 600;
		color: var(--text1);
	}
	@media (min-width: 640px) {
		.tip-mobile {
			display: none;
		}
	}

	/* Goal */
	.goal {
		display: grid;
		place-items: center;
		width: 6rem;
		height: 6rem;
		border-radius: 50%;
		font-size: 2.8rem;
		background: #fbbf24;
		border: 2px solid #b45309;
		box-shadow: 0 6px 0 #b45309;
	}
	.goal-pill {
		margin-top: 1rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, #f59e0b 18%, var(--tile3));
		border-radius: 100px;
		padding: 0.25rem 0.9rem;
	}

	@keyframes flow {
		to {
			stroke-dashoffset: -1000;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(18px) scale(0.92);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes pulse {
		50% {
			outline-color: color-mix(in srgb, var(--accent) 12%, transparent);
		}
	}
	.trail-flow {
		animation: flow 24s linear infinite;
	}
	.rise {
		animation: rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
	}
	@media (prefers-reduced-motion: reduce) {
		.trail-flow,
		.rise,
		.node.is-active {
			animation: none;
		}
		.node {
			transition: none;
		}
		.node:hover,
		.node:active {
			transform: none;
		}
	}
</style>
