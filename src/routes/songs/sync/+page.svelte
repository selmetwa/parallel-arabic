<script lang="ts">
	import { enhance } from '$app/forms';
	import { loadYouTubeApi, youtubeId, type YTPlayer } from '$lib/components/video/youtube';
	import { startsAreValid, timingsFromStarts } from '$lib/data/songs/timing';

	let { data, form } = $props();

	const RATES = [1, 0.75, 0.5];

	let choice = $state(''); // "dialect/slug", or "" for a new song
	let newUrl = $state('');
	let newLyrics = $state('');

	let starts = $state<(number | null)[]>([]);
	let target = $state(0);
	let delay = $state(0.2); // reaction time taken off every tap
	let rate = $state(1);
	let now = $state(0);
	let playing = $state(false);

	let player: YTPlayer | null = null;
	let playerEl = $state<HTMLDivElement>();

	const song = $derived(data.songs.find((s) => `${s.dialect}/${s.slug}` === choice) ?? null);
	const videoId = $derived(song ? song.youtubeId : youtubeId(newUrl));
	const lines = $derived(
		song
			? song.lines.map((l) => l.arabic)
			: newLyrics
					.split('\n')
					.map((l) => l.trim())
					.filter(Boolean)
	);
	const done = $derived(startsAreValid(starts) && starts.length === lines.length);
	const playingLine = $derived.by(() => {
		let found = -1;
		starts.forEach((s, i) => {
			if (s !== null && s <= now) found = i;
		});
		return found;
	});
	const output = $derived(
		done
			? JSON.stringify(
					timingsFromStarts(starts as number[]).map((t, i) => ({ ...t, arabic: lines[i] })),
					null,
					'\t'
				)
			: ''
	);

	// Picking a song or editing new lyrics starts from the song's saved times (or none).
	function reset() {
		starts = song ? song.lines.map((l) => l.start) : lines.map(() => null);
		target = song ? lines.length : 0;
	}

	$effect(() => {
		const id = videoId;
		const el = playerEl;
		if (!id || !el) return;
		let destroyed = false;
		let interval: ReturnType<typeof setInterval> | undefined;
		loadYouTubeApi().then((YT) => {
			if (destroyed) return;
			player = new YT.Player(el, {
				width: '100%',
				height: '100%',
				videoId: id,
				playerVars: { playsinline: 1, rel: 0, controls: 0 },
				events: {
					onReady: () => player?.setPlaybackRate(rate),
					onStateChange: (e: { data: number }) => (playing = e.data === YT.PlayerState.PLAYING)
				}
			});
			interval = setInterval(() => {
				if (player && playing) now = player.getCurrentTime();
			}, 100);
		});
		return () => {
			destroyed = true;
			clearInterval(interval);
			player?.destroy();
			player = null;
			playing = false;
		};
	});

	function round(t: number) {
		return Math.round(Math.max(0, t) * 100) / 100;
	}

	function seek(t: number) {
		player?.seekTo(Math.max(0, t), true);
		now = Math.max(0, t);
	}

	function tap() {
		if (!player || target >= lines.length) return;
		starts[target] = round(player.getCurrentTime() - delay);
		target += 1;
	}

	// Undo the last tap and rewind a little so it can be tapped again.
	function back() {
		if (target === 0) return;
		target -= 1;
		const old = starts[target] ?? starts[target - 1] ?? 0;
		starts[target] = null;
		seek(old - 3);
	}

	// Re-time from line i: rewind to just before it.
	function goTo(i: number) {
		target = i;
		seek((starts[i] ?? starts[i - 1] ?? 0) - 3);
		player?.playVideo();
	}

	function togglePlay() {
		if (playing) player?.pauseVideo();
		else player?.playVideo();
	}

	function setRate(r: number) {
		rate = r;
		player?.setPlaybackRate(r);
	}

	function clearAll() {
		starts = lines.map(() => null);
		target = 0;
		seek(0);
	}

	function onKeydown(e: KeyboardEvent) {
		const el = e.target as HTMLElement;
		if (el.closest('input, textarea, select')) return;
		// A focused button would also "click" on Space; drop focus so only the tap happens.
		if (el instanceof HTMLButtonElement) el.blur();
		if (e.code === 'Space') {
			e.preventDefault();
			tap();
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			back();
		} else if (e.key === 'p') {
			togglePlay();
		}
	}

	function format(t: number | null) {
		if (t === null) return '—';
		const m = Math.floor(t / 60);
		return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
	}
</script>

<svelte:head>
	<title>Sync song timings</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<div class="mx-auto max-w-6xl px-4 py-6 text-text-300">
	<h1 class="text-2xl font-bold">Sync song timings</h1>
	<p class="mt-1 text-sm text-text-200">
		Play the song and press <kbd class="rounded border px-1">Space</kbd> as each line starts.
		<kbd class="rounded border px-1">←</kbd> undoes the last tap and rewinds.
		<kbd class="rounded border px-1">P</kbd> plays or pauses. Click a line to re-time from there.
	</p>

	<div class="mt-4 flex flex-wrap items-end gap-3">
		<label class="flex flex-col text-sm">
			Song
			<select bind:value={choice} onchange={reset} class="mt-1 rounded border border-tile-600 bg-tile-300 px-2 py-1">
				<option value="">New song…</option>
				{#each data.songs as s (`${s.dialect}/${s.slug}`)}
					<option value={`${s.dialect}/${s.slug}`}>{s.title} · {s.artist} ({s.dialect})</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col text-sm">
			Tap delay (s)
			<input
				type="number"
				step="0.05"
				min="0"
				bind:value={delay}
				class="mt-1 w-24 rounded border border-tile-600 bg-tile-300 px-2 py-1"
			/>
		</label>
		<div class="flex gap-1">
			{#each RATES as r (r)}
				<button
					type="button"
					onclick={() => setRate(r)}
					class="rounded-full border border-tile-600 px-3 py-1 text-sm {rate === r
						? 'bg-tile-500 font-semibold'
						: 'bg-tile-300'}">{r}×</button
				>
			{/each}
		</div>
	</div>

	{#if !song}
		<div class="mt-4 grid gap-3 md:grid-cols-2">
			<label class="flex flex-col text-sm">
				YouTube link
				<input
					bind:value={newUrl}
					placeholder="https://www.youtube.com/watch?v=…"
					class="mt-1 rounded border border-tile-600 bg-tile-300 px-2 py-1"
				/>
			</label>
			<label class="flex flex-col text-sm">
				Lyrics, one line per row (repeat the chorus each time it's sung)
				<textarea
					bind:value={newLyrics}
					oninput={reset}
					rows="4"
					dir="auto"
					class="mt-1 rounded border border-tile-600 bg-tile-300 px-2 py-1"
				></textarea>
			</label>
		</div>
	{/if}

	<div class="mt-6 grid gap-6 lg:grid-cols-2">
		<div class="lg:sticky lg:top-6 lg:self-start">
			<div class="relative aspect-video overflow-hidden rounded-lg bg-black">
				{#if videoId}
					{#key videoId}
						<div bind:this={playerEl}></div>
					{/key}
					<!-- Covers the video so clicks never move keyboard focus into the iframe. -->
					<button
						type="button"
						aria-label={playing ? 'Pause' : 'Play'}
						onclick={togglePlay}
						class="absolute inset-0 h-full w-full cursor-pointer"
					></button>
				{:else}
					<p class="flex h-full items-center justify-center text-sm text-white/70">
						Pick a song or paste a YouTube link.
					</p>
				{/if}
			</div>
			<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
				<button
					type="button"
					onclick={togglePlay}
					class="rounded-full bg-text-300 px-4 py-1.5 font-semibold text-tile-300"
					>{playing ? 'Pause' : 'Play'}</button
				>
				<button
					type="button"
					onclick={tap}
					class="rounded-full border border-tile-600 bg-tile-400 px-4 py-1.5">Tap (Space)</button
				>
				<button
					type="button"
					onclick={back}
					class="rounded-full border border-tile-600 bg-tile-300 px-4 py-1.5">Undo (←)</button
				>
				<button type="button" onclick={clearAll} class="ml-auto text-text-200 underline"
					>Clear all</button
				>
				<span class="w-full text-text-200"
					>{format(now)} · {Math.min(target, lines.length)}/{lines.length} lines tapped</span
				>
			</div>

			{#if song}
				<form method="POST" action="?/save" use:enhance class="mt-4 flex items-center gap-3">
					<input type="hidden" name="dialect" value={song.dialect} />
					<input type="hidden" name="slug" value={song.slug} />
					<input type="hidden" name="starts" value={JSON.stringify(starts)} />
					<button
						disabled={!done}
						class="rounded-full bg-text-300 px-4 py-1.5 text-sm font-semibold text-tile-300 disabled:opacity-40"
						>Save to song file</button
					>
					{#if form?.saved}<span class="text-sm text-green-700">{form.saved}</span>{/if}
					{#if form?.message}<span class="text-sm text-red-700">{form.message}</span>{/if}
				</form>
			{:else if output}
				<label class="mt-4 flex flex-col text-sm">
					Timings (send these to Claude)
					<textarea
						readonly
						rows="8"
						value={output}
						class="mt-1 rounded border border-tile-600 bg-tile-300 px-2 py-1 font-mono text-xs"
					></textarea>
				</label>
			{/if}
		</div>

		<ol class="space-y-1">
			{#each lines as line, i (i)}
				<li>
					<button
						type="button"
						onclick={() => goTo(i)}
						class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition {i ===
						target
							? 'ring-2 ring-amber-500'
							: ''} {i === playingLine ? 'bg-tile-500' : 'bg-tile-300'}"
					>
						<span class="w-16 shrink-0 font-mono text-xs text-text-200">{format(starts[i])}</span>
						<span dir="rtl" class="flex-1 text-right text-lg">{line}</span>
					</button>
				</li>
			{/each}
		</ol>
	</div>
</div>
