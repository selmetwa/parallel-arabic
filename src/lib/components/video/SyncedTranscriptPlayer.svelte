<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import { currentDialect } from '$lib/store/store';
	import DefinitionModal from '$lib/components/dialect-shared/sentences/DefinitionModal.svelte';
	import DialectComparisonModal from '$lib/components/dialect-shared/sentences/DialectComparisonModal.svelte';
	import { askChatGTP } from '$lib/components/dialect-shared/story/helpers/ask-chat-gpt';
	import { removeArabicComma } from '$lib/utils/arabic-normalization';
	import type { DialectComparisonSchema } from '$lib/utils/gemini-schemas';
	import { loadYouTubeApi, youtubeId, type YTPlayer } from './youtube';
	import type { SyncedLine, SyncedVideo } from './types';
	import { firstLineWith, keyWordPositions, type KeyWord } from './key-words';

	interface Props {
		video: SyncedVideo;
		/** Shown under the title, e.g. the artist. */
		subtitle?: string;
		badges?: string[];
		/** Taught before the song starts and underlined in the lyrics. */
		keyWords?: KeyWord[];
		backHref?: string;
		backLabel?: string;
		/** Rendered under the player and lyrics, e.g. a song's word list. */
		after?: Snippet;
	}

	let {
		video,
		subtitle,
		badges = [],
		keyWords = [],
		backHref = resolve('/videos'),
		backLabel = 'Back to Videos',
		after
	}: Props = $props();

	const RATES = [1, 0.75, 0.5];

	let playerEl = $state<HTMLDivElement>();
	let player: YTPlayer | null = null;
	let ready = $state(false);
	let playing = $state(false);
	/** -1 until the first line starts (song intros). */
	let current = $state(-1);
	let loop = $state(false);
	let loopIndex = 0;
	let rate = $state(1);
	let show = $state({ transliteration: true, english: true });
	let lastManualScroll = 0;

	const lines = $derived(video.lines ?? []);
	const starts = $derived(lines.map((l) => parseFloat(l.start)));
	const keyHits = $derived(lines.map((l) => keyWordPositions(l.arabic.text, keyWords)));
	const keyFirstLine = $derived(keyWords.map((k) => firstLineWith(lines.map((l) => l.arabic.text), k)));

	// "Before you listen" is open until the singing starts, then folds away once.
	let wordsOpen = $state(true);
	let wordsAutoClosed = false;
	/** While previewing a key word, pause at the end of its line. */
	let stopAt: number | null = null;

	function lineEnd(i: number) {
		return starts[i] + parseFloat(lines[i].dur);
	}

	function indexAt(t: number) {
		if (!starts.length || t < starts[0] - 0.05) return -1;
		let i = 0;
		while (i + 1 < starts.length && starts[i + 1] <= t + 0.05) i++;
		return i;
	}

	function formatTime(sec: number) {
		const s = Math.floor(sec);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	}

	onMount(() => {
		currentDialect.set(video.dialect);

		// The layout caps content width; this page wants the whole screen.
		const root = document.documentElement;
		const originalWidth = getComputedStyle(root).getPropertyValue('--layout-width');
		root.style.setProperty('--layout-width', '2400px');

		const markManualScroll = () => (lastManualScroll = Date.now());
		window.addEventListener('wheel', markManualScroll, { passive: true });
		window.addEventListener('touchmove', markManualScroll, { passive: true });

		let destroyed = false;
		let interval: ReturnType<typeof setInterval> | undefined;
		const id = youtubeId(video.url);
		if (id && playerEl) {
			loadYouTubeApi().then((YT) => {
				if (destroyed || !playerEl) return;
				player = new YT.Player(playerEl, {
					width: '100%',
					height: '100%',
					videoId: id,
					playerVars: { playsinline: 1, rel: 0 },
					events: {
						onReady: () => (ready = true),
						onStateChange: (e: { data: number }) => (playing = e.data === YT.PlayerState.PLAYING)
					}
				});
				// One timer for the page's life; it only reads the clock while playing.
				interval = setInterval(onTick, 100);
			});
		}

		return () => {
			destroyed = true;
			clearInterval(interval);
			window.removeEventListener('wheel', markManualScroll);
			window.removeEventListener('touchmove', markManualScroll);
			root.style.setProperty('--layout-width', originalWidth);
			player?.destroy();
		};
	});

	function onTick() {
		if (!player || !playing) return;
		const t = player.getCurrentTime();
		if (stopAt !== null && t >= stopAt) {
			stopAt = null;
			player.pauseVideo();
			return;
		}
		if (loop && t >= lineEnd(loopIndex)) {
			player.seekTo(starts[loopIndex], true);
			return;
		}
		const i = indexAt(t);
		if (i !== current) current = i;
		if (i >= 0 && stopAt === null && !wordsAutoClosed) {
			wordsAutoClosed = true;
			wordsOpen = false;
		}
	}

	function hearKeyWord(k: number) {
		const i = keyFirstLine[k];
		if (i < 0 || !player) return;
		loop = false;
		stopAt = lineEnd(i);
		player.seekTo(starts[i], true);
		player.playVideo();
	}

	function startSong() {
		stopAt = null;
		player?.seekTo(0, true);
		player?.playVideo();
	}

	// Keep the playing line in view, unless the learner is scrolling around.
	$effect(() => {
		if (current < 0 || (wordsOpen && keyWords.length) || Date.now() - lastManualScroll < 3000) return;
		const el = document.getElementById(`line-${current}`);
		const desktop = window.matchMedia('(min-width: 1024px)').matches;
		el?.scrollIntoView({ behavior: 'smooth', block: desktop ? 'center' : 'start' });
	});

	function playLine(i: number) {
		if (i < 0 || i >= lines.length) return;
		current = i;
		loopIndex = i;
		lastManualScroll = 0;
		player?.seekTo(starts[i], true);
		player?.playVideo();
	}

	function togglePlay() {
		if (!player) return;
		if (playing) player.pauseVideo();
		else player.playVideo();
	}

	function toggleLoop() {
		loop = !loop;
		loopIndex = Math.max(current, 0);
	}

	function setRate(r: number) {
		rate = r;
		player?.setPlaybackRate(r);
	}

	function onKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement;
		if (target.closest('input, textarea, [contenteditable], [role="dialog"]')) return;
		if (e.key === 'ArrowRight') playLine(current + 1);
		else if (e.key === 'ArrowLeft') playLine(Math.max(current - 1, 0));
		else return;
		e.preventDefault();
	}

	// --- Word definitions -------------------------------------------------
	const emptyWord = { english: '', arabic: '', transliterated: '', description: '', isLoading: false, type: '' };
	let activeWord = $state({ ...emptyWord });
	let isDefinitionOpen = $state(false);

	async function defineWord(word: string, line: SyncedLine) {
		const clean = removeArabicComma(word).replace(/[.,!?؟،:"]/g, '');
		if (!clean) return;
		player?.pauseVideo();
		activeWord = { ...emptyWord, isLoading: true };
		isDefinitionOpen = true;
		const res = await askChatGTP(
			clean,
			'arabic',
			{ arabic: line.arabic.text, english: line.english.text, transliteration: line.transliteration.text },
			video.dialect
		);
		activeWord = {
			english: clean,
			arabic: clean,
			transliterated: clean,
			description: res.message.message.content,
			isLoading: false,
			type: 'arabic'
		};
	}

	// --- Save a line ------------------------------------------------------
	let saveNote = $state<{ index: number; text: string } | null>(null);

	async function saveLine(i: number) {
		const line = lines[i];
		const res = await fetch('/api/save-word', {
			method: 'POST',
			headers: { accept: 'application/json' },
			body: JSON.stringify({
				activeWordObj: {
					english: line.english.text,
					arabic: line.arabic.text,
					transliterated: line.transliteration.text
				}
			})
		});
		const data = await res.json().catch(() => ({ message: 'Something went wrong' }));
		saveNote = { index: i, text: data.message };
		setTimeout(() => (saveNote = null), 3000);
	}

	// --- Dialect comparison -----------------------------------------------
	let isComparisonOpen = $state(false);
	let comparisonData = $state<DialectComparisonSchema | null>(null);
	let isComparing = $state(false);
	let comparisonText = $state('');
	let comparisonEnglish = $state('');
	let comparisonError = $state<string | null>(null);

	async function compareLine(line: SyncedLine) {
		player?.pauseVideo();
		isComparing = true;
		isComparisonOpen = true;
		comparisonData = null;
		comparisonText = line.arabic.text;
		comparisonEnglish = line.english.text;
		comparisonError = null;
		try {
			const res = await fetch('/api/compare-dialects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					text: line.arabic.text,
					currentDialect: video.dialect,
					transliteration: line.transliteration.text,
					english: line.english.text
				})
			});
			if (res.ok) {
				comparisonData = await res.json();
			} else {
				const err = await res.json().catch(() => ({ message: 'Failed to compare dialects' }));
				comparisonError = err.message || 'Failed to compare dialects. Please try again.';
			}
		} catch (e) {
			comparisonError = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
		} finally {
			isComparing = false;
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#snippet pill(label: string, active: boolean, onclick: () => void, title?: string)}
	<button
		type="button"
		{onclick}
		{title}
		aria-pressed={active}
		class="shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors {active
			? 'border-text-300 bg-text-300 text-tile-200'
			: 'border-tile-600 text-text-200 hover:text-text-300 hover:border-text-200'}"
	>
		{label}
	</button>
{/snippet}

<div class="min-h-screen bg-tile-200">
	<div class="mx-auto max-w-[1400px] lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10 lg:px-8 lg:py-6">
		<!-- On mobile this column dissolves so the player can stick over the lyrics. -->
		<div class="contents lg:sticky lg:top-6 lg:block lg:self-start">
			<header class="px-4 pt-4 pb-3 lg:px-0 lg:pt-0">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass a resolved path -->
				<a href={backHref} class="inline-flex items-center gap-1 text-sm text-text-200 hover:text-text-300">
					<span aria-hidden="true">←</span>
					{backLabel}
				</a>
				<div class="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
					<h1 class="text-2xl font-bold text-text-300 lg:text-3xl">{video.title.english}</h1>
					<span class="text-2xl text-text-200 lg:text-3xl" dir="rtl" lang="ar">{video.title.arabic}</span>
				</div>
				{#if subtitle || badges.length}
					<p class="mt-1 text-sm text-text-200">
						{[subtitle, ...badges].filter(Boolean).join(' · ')}
					</p>
				{/if}
			</header>

			<div class="sticky top-0 z-20 bg-tile-200 lg:static">
				<div class="aspect-video overflow-hidden bg-black lg:rounded-xl lg:shadow-lg">
					{#if video.url}
						<div bind:this={playerEl} class="h-full w-full"></div>
					{:else}
						<div class="flex h-full items-center justify-center text-sm text-white/70">No video available.</div>
					{/if}
				</div>

				<div class="flex items-center gap-2 overflow-x-auto border-b border-tile-600 px-4 py-2.5 lg:mt-4 lg:flex-wrap lg:overflow-visible lg:border-0 lg:px-0">
					<button
						type="button"
						onclick={() => playLine(Math.max(current - 1, 0))}
						class="shrink-0 rounded-full p-2 text-text-200 hover:bg-tile-400 hover:text-text-300"
						aria-label="Previous line"
						title="Previous line (←)"
					>
						<svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
					</button>
					<button
						type="button"
						onclick={togglePlay}
						disabled={!ready}
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-text-300 text-tile-200 disabled:opacity-40"
						aria-label={playing ? 'Pause' : 'Play'}
					>
						{#if playing}
							<svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z" /></svg>
						{:else}
							<svg class="ml-0.5 h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
						{/if}
					</button>
					<button
						type="button"
						onclick={() => playLine(current + 1)}
						class="shrink-0 rounded-full p-2 text-text-200 hover:bg-tile-400 hover:text-text-300"
						aria-label="Next line"
						title="Next line (→)"
					>
						<svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" /></svg>
					</button>

					<span class="mx-1 h-6 w-px shrink-0 bg-tile-600" aria-hidden="true"></span>

					{@render pill('⟲ Loop line', loop, toggleLoop, 'Repeat the current line')}
					{#each RATES as r (r)}
						{@render pill(`${r}×`, rate === r, () => setRate(r))}
					{/each}

					<span class="mx-1 h-6 w-px shrink-0 bg-tile-600" aria-hidden="true"></span>

					{#if keyWords.length}
						{@render pill('Key words', wordsOpen, () => (wordsOpen = !wordsOpen))}
					{/if}
					{@render pill('Transliteration', show.transliteration, () => (show.transliteration = !show.transliteration))}
					{@render pill('English', show.english, () => (show.english = !show.english))}
				</div>
			</div>

			<p class="hidden pt-3 text-sm text-text-200 lg:block">
				Tap a line to jump to it. Tap an Arabic word to see what it means.
			</p>
		</div>

		<!-- Lyrics -->
		<section aria-label="Lyrics" class="px-4 pt-4 pb-24 lg:px-0 lg:pt-0 lg:pb-[40vh]">
			{#if wordsOpen && keyWords.length}
				<div class="mb-8 rounded-2xl border-2 border-tile-600 bg-tile-400 p-5 shadow-lg">
					<h2 class="text-xl font-bold text-text-300">Before you listen</h2>
					<p class="mt-1 text-sm text-text-200">
						Learn these {keyWords.length} words first, then listen for them. Each one is underlined in the lyrics.
					</p>
					<ul class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
						{#each keyWords as word, k (word.arabic)}
							<li class="flex items-center gap-3 rounded-xl border border-tile-500 bg-tile-300 px-4 py-3">
								<div class="min-w-0 flex-1">
									<p class="text-2xl font-semibold text-text-300" dir="rtl" lang="ar">{word.arabic}</p>
									<p class="text-sm text-text-200">{word.transliteration}</p>
									<p class="text-sm text-text-300">{word.english}</p>
								</div>
								{#if keyFirstLine[k] >= 0}
									<button
										type="button"
										onclick={() => hearKeyWord(k)}
										disabled={!ready}
										class="shrink-0 rounded-full border border-tile-600 px-3 py-1.5 text-sm font-semibold text-text-300 hover:bg-tile-500 disabled:opacity-40"
										title="Play the line it's sung in"
									>
										▶ Hear it
									</button>
								{/if}
							</li>
						{/each}
					</ul>
					<div class="mt-5 flex flex-wrap items-center gap-3">
						{#if current === -1}
							<button
								type="button"
								onclick={startSong}
								disabled={!ready}
								class="rounded-full bg-text-300 px-5 py-2.5 font-semibold text-tile-200 disabled:opacity-40"
							>
								▶ Start the song
							</button>
						{/if}
						<button
							type="button"
							onclick={() => (wordsOpen = false)}
							class="rounded-full px-4 py-2 text-sm text-text-200 hover:text-text-300"
						>
							{current === -1 ? 'Skip to the lyrics' : 'Back to the lyrics'}
						</button>
					</div>
				</div>
			{/if}

			{#if current === -1 && starts.length && starts[0] > 5}
				<button
					type="button"
					onclick={() => playLine(0)}
					class="mb-6 rounded-full border border-tile-600 px-4 py-2 text-sm text-text-200 hover:text-text-300"
				>
					♪ Words start at {formatTime(starts[0])} · skip the intro
				</button>
			{/if}

			{#if lines.length}
				<ol class="space-y-1">
					{#each lines as line, i (i)}
						{@const active = i === current}
						<li
							id="line-{i}"
							class="relative scroll-mt-[calc(56.25vw+4.5rem)] rounded-xl transition-all duration-300 lg:scroll-mt-0 {active
								? 'bg-tile-400 opacity-100'
								: 'opacity-45 hover:opacity-80'}"
						>
							<div
								role="button"
								tabindex="0"
								onclick={() => playLine(i)}
								onkeydown={(e) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										playLine(i);
									}
								}}
								class="cursor-pointer px-4 py-3"
							>
								<p dir="rtl" lang="ar" class="flex flex-wrap gap-x-2 text-2xl leading-relaxed text-text-300 lg:text-3xl {active ? 'font-semibold' : ''}">
									{#each line.arabic.text.split(' ') as word, w (w)}
										<button
											type="button"
											onclick={(e) => {
												e.stopPropagation();
												defineWord(word, line);
											}}
											class="rounded px-0.5 decoration-2 underline-offset-8 hover:underline focus-visible:underline {keyHits[i].has(w)
												? 'underline decoration-dotted decoration-amber-500'
												: ''}"
										>
											{word}
										</button>
									{/each}
								</p>
								{#if show.transliteration}
									<p class="mt-1 text-base text-text-200 lg:text-lg">{line.transliteration.text}</p>
								{/if}
								{#if show.english}
									<p class="text-base lg:text-lg {active ? 'text-text-300' : 'text-text-200'}">
										{line.english.text}
									</p>
								{/if}
							</div>

							{#if active}
								<div class="flex items-center gap-1 px-3 pb-2 text-sm text-text-200">
									<button
										type="button"
										onclick={() => saveLine(i)}
										class="rounded-full px-3 py-1 hover:bg-tile-500 hover:text-text-300"
									>
										＋ Save line
									</button>
									<button
										type="button"
										onclick={() => compareLine(line)}
										class="rounded-full px-3 py-1 hover:bg-tile-500 hover:text-text-300"
									>
										⇄ Other dialects
									</button>
									{#if saveNote?.index === i}
										<span class="px-2" role="status">{saveNote.text}</span>
									{/if}
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			{:else}
				<p class="py-12 text-center text-text-200">No transcript available for this video.</p>
			{/if}
		</section>
	</div>

	{#if after}
		<div class="mx-auto max-w-[1400px] px-4 pb-16 lg:px-8">{@render after()}</div>
	{/if}
</div>

<DefinitionModal
	activeWordObj={activeWord}
	isModalOpen={isDefinitionOpen}
	closeModal={() => (isDefinitionOpen = false)}
	dialect={video.dialect}
/>

<DialectComparisonModal
	isOpen={isComparisonOpen}
	closeModal={() => (isComparisonOpen = false)}
	originalText={comparisonText}
	originalEnglish={comparisonEnglish}
	{comparisonData}
	isLoading={isComparing}
	error={comparisonError}
	currentDialect={video.dialect}
/>
