<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const shorts = $derived(data.shorts);
	let current = $state(0);
	let soundOn = $state(false);
	let paused = $state(false);
	// Counts down locally from what the server knew at load.
	let remaining = $state<number | null>(initialRemaining());
	let videos = $state<HTMLVideoElement[]>([]);
	let slides = $state<HTMLElement[]>([]);
	/** Clips that already counted (activity + free views), once each per visit. */
	const counted = new SvelteSet<string>();

	function initialRemaining() {
		return data.remainingFreeViews;
	}

	/** Free views are used up and this clip wasn't one of them. */
	const locked = $derived(
		remaining !== null && remaining <= 0 && !!shorts[current] && !counted.has(shorts[current].id)
	);

	// The slide most in view becomes current.
	$effect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const index = Number((entry.target as HTMLElement).dataset.index);
					if (index !== current) {
						current = index;
						paused = false;
					}
				}
			},
			{ threshold: 0.6 }
		);
		for (const slide of slides) if (slide) observer.observe(slide);
		return () => observer.disconnect();
	});

	// Only the current clip plays; the others rewind so they start over.
	$effect(() => {
		videos.forEach((video, i) => {
			if (!video) return;
			video.muted = !soundOn;
			if (i === current && !locked && !paused) {
				video.play().catch(() => {});
			} else {
				video.pause();
				if (i !== current) video.currentTime = 0;
			}
		});
	});

	function tap() {
		if (!soundOn) soundOn = true;
		else paused = !paused;
	}

	function progress(i: number) {
		const video = videos[i];
		const short = shorts[i];
		if (!video?.duration || !short || counted.has(short.id)) return;
		if (video.currentTime / video.duration < 0.8) return;
		counted.add(short.id);
		fetch('/api/activity', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ kind: 'watch' })
		}).catch(() => {});
		if (remaining !== null) {
			remaining = Math.max(0, remaining - 1);
			fetch('/api/track-short-view', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ count: 1 })
			}).catch(() => {});
		}
	}
</script>

<div class="fixed inset-0 z-50 flex flex-col bg-[#091c25]">
	<header
		class="absolute left-0 right-0 top-0 z-20 flex items-center gap-3 bg-gradient-to-b from-black/70 to-transparent p-4"
	>
		<a
			href="/"
			class="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
			aria-label="Back home"
		>
			<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
			</svg>
		</a>
		<div>
			<h1 class="text-lg font-bold text-white">Watch</h1>
			<p class="text-xs text-white/60">
				{soundOn ? 'Tap to pause' : 'Tap for sound'} · swipe for the next one
			</p>
		</div>
		{#if remaining !== null}
			<span class="ml-auto rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
				{remaining} free {remaining === 1 ? 'clip' : 'clips'} left
			</span>
		{/if}
	</header>

	{#if shorts.length === 0}
		<div class="flex flex-1 items-center justify-center p-8 text-center text-white/70">
			New clips are on the way. Check back soon.
		</div>
	{:else}
		<div class="h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain">
			{#each shorts as short, i (short.id)}
				<section
					bind:this={slides[i]}
					data-index={i}
					class="relative flex h-full snap-start snap-always items-center justify-center"
				>
					<video
						bind:this={videos[i]}
						class="h-full max-h-full w-full max-w-[calc(100dvh*9/16)] object-contain"
						src={Math.abs(i - current) <= 2 ? short.src : undefined}
						poster={short.poster}
						preload={Math.abs(i - current) <= 1 ? 'auto' : 'none'}
						playsinline
						loop
						muted
						aria-label={short.title}
						ontimeupdate={() => progress(i)}
					></video>
					<button
						type="button"
						class="absolute inset-0"
						aria-label={!soundOn ? 'Turn on sound' : paused ? 'Play' : 'Pause'}
						onclick={tap}
					></button>

					{#if i === current && paused}
						<div
							class="pointer-events-none absolute inset-0 flex items-center justify-center"
							aria-hidden="true"
						>
							<div class="rounded-full bg-black/50 p-5 text-white">
								<svg class="h-10 w-10" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
							</div>
						</div>
					{/if}

					<div
						class="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent p-4 pb-8"
					>
						<p class="text-sm font-semibold text-white">{short.title}</p>
						<a
							href={short.learnHref}
							class="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#091c25] hover:bg-white/90"
						>
							Learn this
						</a>
					</div>
				</section>
			{/each}
		</div>
	{/if}

	{#if locked}
		<div class="absolute inset-0 z-30 flex items-center justify-center bg-black/90 p-6">
			<div class="w-full max-w-md rounded-2xl border-2 border-tile-600 bg-tile-400 p-8 text-center">
				<h2 class="mb-3 text-2xl font-bold text-text-300">You've watched your free clips</h2>
				<p class="mb-6 text-text-200">
					Subscribe to keep watching, along with unlimited lessons, stories and review.
				</p>
				<a
					href="/pricing"
					class="mb-3 block w-full rounded-lg bg-tile-600 px-6 py-3 font-bold text-text-300 hover:bg-tile-500"
				>
					See plans
				</a>
				<a href="/" class="block text-sm text-text-200 underline">Back home</a>
			</div>
		</div>
	{/if}
</div>
