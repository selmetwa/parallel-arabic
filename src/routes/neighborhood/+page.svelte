<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import { awardGameXp } from '$lib/games/game-xp';
	import { noteGameSignup } from '$lib/games/signup-source';
	import Backdrop from '$lib/components/neighborhood/Backdrop.svelte';
	import ChapterTracker from '$lib/components/neighborhood/ChapterTracker.svelte';
	import ChapterWrap from '$lib/components/neighborhood/ChapterWrap.svelte';
	import FirstEntry from '$lib/components/neighborhood/FirstEntry.svelte';
	import GenderChoice from '$lib/components/neighborhood/GenderChoice.svelte';
	import LessonBeat from '$lib/components/neighborhood/LessonBeat.svelte';
	import PracticeBeat from '$lib/components/neighborhood/PracticeBeat.svelte';
	import Joystick from '$lib/components/neighborhood/Joystick.svelte';
	import LearnStep from '$lib/components/neighborhood/LearnStep.svelte';
	import ScriptedScene from '$lib/components/neighborhood/ScriptedScene.svelte';
	import TalkPanel from '$lib/components/neighborhood/TalkPanel.svelte';
	import { createBridge } from '$lib/neighborhood/bridge';
	import { CAST, type CharacterId } from '$lib/neighborhood/cast';
	import {
		CHAPTERS,
		applyAction,
		atWrap,
		beatDone,
		currentBeat,
		currentChapter,
		currentScene,
		getChapter,
		type Gender,
		metCharacters,
		placeFor,
		sceneTarget,
		type StoryAction,
		type WorldState
	} from '$lib/neighborhood/chapters';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import { readLocal, writeLocal } from '$lib/neighborhood/local';
	import type { Memories } from '$lib/neighborhood/memory';
	import { PLACES, entranceOf, peopleOn } from '$lib/neighborhood/places';
	import type { Chapter, ScriptedScene as Scripted, TalkScene } from '$lib/neighborhood/story/types';

	let { data } = $props();

	const signedIn = untrack(() => !!data.user);
	/** The server keeps the world and memories; otherwise this browser does. */
	const persisted = untrack(() => data.persisted);
	const bridge = createBridge();

	type Open =
		| { kind: 'gender' }
		| { kind: 'first' }
		| { kind: 'learn' }
		| { kind: 'lesson' }
		| { kind: 'practice' }
		| { kind: 'scene' }
		| { kind: 'visit'; id: CharacterId }
		| { kind: 'wrap'; chapter: Chapter };

	let world = $state<WorldState>(untrack(() => data.world));
	/** Kept in this browser when the server doesn't: what each character remembers. */
	let memories = $state<Memories>({});
	let near = $state<CharacterId | null>(null);
	let open = $state<Open | null>(null);
	let gate = $state<'signup' | 'daily' | null>(null);
	/** A passing word from someone the story hasn't introduced yet. */
	let aside = $state<string | null>(null);
	let moving = $state(false);
	let loaded = $state(false);
	let failed = $state(false);
	let touch = $state(false);
	/** Past the title screen: the game fills the screen. */
	let playing = $state(false);
	/** The browser's own fullscreen; Esc leaves it, and the game keeps filling the window. */
	let fullscreen = $state(false);
	let canFullscreen = $state(false);
	let host: HTMLDivElement;
	let stage: HTMLDivElement;
	let chapterStartedAt = Date.now();

	const otherDialect = $derived(!!data.targetDialect && data.targetDialect !== NEIGHBORHOOD_DIALECT);
	const chapter = $derived(getChapter(world.story.chapter));
	const scene = $derived(currentScene(world));
	const beat = $derived(currentBeat(world));
	/** A practice beat's backdrop: a phone call has none, it happens over the map. */
	const practice = $derived(beat?.kind === 'practice' ? beat : null);
	const place = $derived(placeFor(world));

	// Who stands around, and the "!" over whoever the story sends you to.
	$effect(() => {
		bridge.visible = new Set(peopleOn(PLACES[place], world));
		const target = sceneTarget(world);
		bridge.markers = new Set(target ? [target] : []);
	});

	$effect(() => {
		const next = place;
		untrack(() => {
			bridge.entrance = entranceOf(PLACES[next], world);
			if (loaded) bridge.goTo(next);
		});
	});

	$effect(() => {
		bridge.paused = !playing || open !== null || gate !== null;
		bridge.lifted =
			open?.kind === 'visit' || open?.kind === 'practice' || (open?.kind === 'scene' && !scene?.backdrop);
	});

	// Only the game moves while it fills the screen: no page scrolling underneath.
	$effect(() => {
		if (!playing) return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = prev;
		};
	});

	onMount(() => {
		if (!persisted) {
			const local = readLocal();
			// Signed in before the tables exist: the browser copy is the only one.
			if (!signedIn || local.world.story.done.length || local.world.story.chapter) world = local.world;
			memories = local.memories;
		}
		touch = matchMedia('(pointer: coarse)').matches;
		bridge.place = placeFor(world);
		bridge.entrance = entranceOf(PLACES[bridge.place], world);
		canFullscreen = !!stage.requestFullscreen;
		const onFullscreen = () => (fullscreen = document.fullscreenElement === stage);
		document.addEventListener('fullscreenchange', onFullscreen);

		const enteredAt = Date.now();
		trackEvent('neighborhood_entered', { signed_in: signedIn, visits: data.visits, chapters_done: world.story.done.length });
		const left = () =>
			trackEvent('neighborhood_left', { seconds: Math.round((Date.now() - enteredAt) / 1000), chapter: world.story.chapter });
		addEventListener('pagehide', left);

		const offNear = bridge.on('near', (id) => (near = id));
		const offTalk = bridge.on('talk', (id) => {
			if (!gate && !open) talkTo(id);
		});
		const offReady = bridge.on('ready', () => (loaded = true));

		let stop: (() => void) | null = null;
		let cancelled = false;
		import('$lib/neighborhood/world')
			.then(({ startWorld }) => {
				if (!cancelled) stop = startWorld(host, bridge);
			})
			.catch((e) => {
				console.error('[neighborhood] world failed to load', e);
				failed = true;
			});

		return () => {
			cancelled = true;
			left();
			removeEventListener('pagehide', left);
			offNear();
			offTalk();
			offReady();
			document.removeEventListener('fullscreenchange', onFullscreen);
			if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
			stop?.();
		};
	});

	function play() {
		if (playing) return;
		playing = true;
		enterFullscreen();
		trackEvent('neighborhood_play_started', { chapters_done: world.story.done.length });
		if (!world.gender) open = { kind: 'gender' };
		else if (!world.story.chapter && !world.story.done.length) open = { kind: 'first' };
	}

	async function pickGender(gender: Exclude<Gender, null>) {
		trackEvent('neighborhood_gender_set', { gender });
		await move('gender', gender);
		open = !world.story.chapter && !world.story.done.length ? { kind: 'first' } : null;
	}

	function enterFullscreen() {
		// Not everywhere (iPhone Safari): the game still fills the window.
		stage.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
	}

	function quit() {
		playing = false;
		open = null;
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	}

	function onTitleKey(e: KeyboardEvent) {
		if (!playing && loaded && e.key === 'Enter') play();
	}

	function setWorld(next: WorldState) {
		world = next;
		if (!persisted) writeLocal(world, memories);
	}

	/** One step through the story: saved by the server when signed in, here otherwise. */
	async function move(action: StoryAction, value: string): Promise<string | null> {
		moving = true;
		try {
			if (signedIn) {
				const res = await fetch('/api/neighborhood/progress', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						action,
						...(action === 'gender' ? { gender: value } : { chapterId: value }),
						...(persisted ? {} : { world })
					})
				});
				if (res.ok) {
					const result = await res.json();
					setWorld(result.world);
					return result.finished ?? null;
				}
			}
			const result = applyAction(world, action, value);
			setWorld(result.world);
			return result.finished;
		} finally {
			moving = false;
		}
	}

	async function begin(chapterId: string, skipped: boolean) {
		await move(skipped ? 'skip' : 'start', chapterId);
		chapterStartedAt = Date.now();
		trackEvent('neighborhood_chapter_started', { chapter: chapterId, resumed: false, skipped });
		show();
	}

	/**
	 * What to show for where the player is in the chapter. Lessons, story phrases,
	 * phone calls and the wrap-up open by themselves; anyone to talk to waits for
	 * the player to walk up.
	 */
	function show() {
		const now = currentBeat(world);
		if (!world.story.chapter) open = null;
		else if (atWrap(world)) open = { kind: 'wrap', chapter: getChapter(world.story.chapter)! };
		else if (now?.kind === 'learn') open = { kind: 'learn' };
		else if (now?.kind === 'lesson') open = { kind: 'lesson' };
		else if (now?.kind === 'practice' && now.place === 'phone') open = { kind: 'practice' };
		else open = null;
	}

	async function go() {
		const next = currentChapter(world);
		if (!next) return;
		if (!world.story.chapter) return begin(next.id, false);
		trackEvent('neighborhood_chapter_started', { chapter: next.id, resumed: true });
		// A conversation whose goals were all met before the player left.
		if (beatDone(world, next.id, world.story.beat)) await move('advance', next.id);
		show();
	}

	/** The current beat is finished: on to the next. Live conversations are marked by the server as you talk. */
	async function beatFinished(talked = false) {
		const id = world.story.chapter!;
		const kind = currentBeat(world)?.kind;
		if (kind === 'learn') trackEvent('neighborhood_learn_done', { chapter: id });
		if (!talked) await move('beat-done', id);
		await move('advance', id);
		show();
	}

	async function wrapDone(done: Chapter) {
		const finished = await move('advance', done.id);
		if (finished) {
			trackEvent('neighborhood_chapter_done', {
				chapter: finished,
				minutes: Math.round((Date.now() - chapterStartedAt) / 60000)
			});
			if (signedIn) awardGameXp();
		}
		const next = CHAPTERS.find((c) => c.after.includes(done.id));
		if (next) await begin(next.id, false);
		else open = null;
	}

	function talkTo(id: CharacterId) {
		if (id === sceneTarget(world)) open = { kind: currentBeat(world)?.kind === 'practice' ? 'practice' : 'scene' };
		else if (metCharacters(world).includes(id)) open = { kind: 'visit', id };
		else {
			aside = `${CAST[id].name} smiles and nods. You'll get to know them later in your story.`;
			setTimeout(() => (aside = null), 3500);
		}
	}

	function closeTalk(id: CharacterId, conversation: { role: 'user' | 'assistant'; content: string }[]) {
		if (open?.kind === 'visit' || open?.kind === 'scene') open = null;
		if (conversation.filter((t) => t.role === 'user').length < 2) return;
		// Remembering happens in the background; the street carries on.
		fetch('/api/neighborhood/remember', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ characterId: id, conversation, ...(persisted ? {} : { facts: memories[id] ?? [] }) })
		})
			.then((r) => (r.ok ? r.json() : null))
			.then((result) => {
				if (persisted || !Array.isArray(result?.facts)) return;
				memories = { ...memories, [id]: result.facts };
				writeLocal(world, memories);
			})
			.catch(() => {});
	}

	function hitLimit(kind: 'signup' | 'daily') {
		open = null;
		gate = kind;
	}
</script>

<svelte:head>
	<title>The Neighborhood: land in Cairo and learn Egyptian Arabic as you go | Parallel Arabic</title>
	<meta
		name="description"
		content="A 16-bit story set in Cairo: get through the airport, take a taxi to Shubra and meet your neighbors, learning the Egyptian Arabic you need one chapter at a time."
	/>
</svelte:head>

<svelte:window onkeydown={onTitleKey} />

<section class="wrap">
	<header class="top">
		<div>
			<h1>The Neighborhood</h1>
			<p class="sub">
				Cairo · Egyptian Arabic{#if !touch} · <kbd>WASD</kbd> or arrows to walk, <kbd>E</kbd> to talk{/if}
			</p>
		</div>
	</header>

	{#if otherDialect}
		<p class="note">This street speaks Egyptian Arabic. Streets in more cities are on the way.</p>
	{/if}

	<div class="stage" class:playing bind:this={stage}>
		<div class="world" bind:this={host}></div>

		{#if !playing && !failed}
			<div class="title-screen">
				<p class="title-ar" lang="ar" dir="rtl">الحِتّة</p>
				<h2 class="title">The Neighborhood</h2>
				<p class="tagline">You've just landed in Cairo. Learn Egyptian Arabic one day at a time.</p>
				<button type="button" class="play" disabled={!loaded} onclick={play}>
					{loaded ? (world.story.done.length || world.story.chapter ? 'Continue' : 'Play') : 'Loading…'}
				</button>
				{#if loaded && !touch}<p class="controls"><kbd>Enter</kbd> to start · <kbd>WASD</kbd> or arrows to walk · <kbd>E</kbd> to talk</p>{/if}
			</div>
		{/if}

		{#if playing && !open && !gate}
			<div class="hud-right">
				{#if canFullscreen && !fullscreen}
					<button type="button" class="hud-btn" onclick={enterFullscreen} aria-label="Full screen">⛶</button>
				{/if}
				<button type="button" class="hud-btn" onclick={quit}>Exit</button>
			</div>
		{/if}

		{#if failed}
			<div class="cover">The street didn't load. Refresh to try again.</div>
		{/if}

		{#if loaded && playing}
			<div class="hud-left">
				<ChapterTracker {world} onGo={go} />
			</div>

			{#if aside}
				<p class="aside" role="status">{aside}</p>
			{/if}

			{#if near && !open && !gate}
				<div class="prompt">
					{#if touch}
						<button type="button" class="talk" onclick={() => bridge.interact()}>Talk to {CAST[near].name}</button>
					{:else}
						<span>Press <kbd>E</kbd> to talk to {CAST[near].name}</span>
					{/if}
				</div>
			{/if}

			{#if touch && !open && !gate}
				<div class="stick">
					<Joystick stick={bridge.stick} />
				</div>
			{/if}
		{/if}

		{#if open}
			{@const dialogue = open.kind === 'scene' || open.kind === 'visit' || (open.kind === 'practice' && practice?.mode === 'exchanges')}
			{#if open.kind === 'scene' && scene?.backdrop}
				<Backdrop place={scene.backdrop} characterId={scene.characterId} />
			{/if}
			<div class="layer" class:dialogue class:wide={open.kind === 'lesson' || (open.kind === 'practice' && !dialogue)}>
				{#if open.kind === 'gender'}
					<GenderChoice onPick={pickGender} />
				{:else if open.kind === 'first'}
					<FirstEntry onPick={begin} />
				{:else if open.kind === 'learn' && chapter}
					{#key chapter.id}
						<LearnStep {chapter} onDone={() => beatFinished()} onLeave={() => (open = null)} />
					{/key}
				{:else if open.kind === 'lesson' && beat?.kind === 'lesson'}
					{#key `${chapter?.id}:${world.story.beat}`}
						<LessonBeat
							unit={beat.unit}
							part={beat.part}
							title={beat.title}
							onDone={() => beatFinished()}
							onLeave={() => (open = null)}
						/>
					{/key}
				{:else if open.kind === 'practice' && chapter && practice}
					{#key `${chapter.id}:${world.story.beat}`}
						<PracticeBeat
							{chapter}
							beat={practice}
							gender={world.gender}
							onDone={() => beatFinished()}
							onLeave={() => (open = null)}
						/>
					{/key}
				{:else if open.kind === 'scene' && chapter && scene}
					{#key `${chapter.id}:${world.story.beat}`}
						{#if scene.mode === 'scripted'}
							<ScriptedScene
								{chapter}
								scene={scene as Scripted}
								gender={world.gender}
								onDone={() => beatFinished()}
								onLeave={() => (open = null)}
							/>
						{:else}
							<TalkPanel
								characterId={(scene as TalkScene).characterId}
								{world}
								{chapter}
								sceneIndex={beat?.kind === 'scene' ? beat.index : 0}
								beat={world.story.beat}
								facts={memories[scene.characterId] ?? []}
								{persisted}
								{signedIn}
								onWorld={setWorld}
								onLimit={hitLimit}
								onClose={(c) => closeTalk(scene.characterId, c)}
								onDone={() => beatFinished(true)}
							/>
						{/if}
					{/key}
				{:else if open.kind === 'visit'}
					{@const id = open.id}
					{#key id}
						<TalkPanel
							characterId={id}
							{world}
							facts={memories[id] ?? []}
							{persisted}
							{signedIn}
							onWorld={setWorld}
							onLimit={hitLimit}
							onClose={(c) => closeTalk(id, c)}
						/>
					{/key}
				{:else if open.kind === 'wrap'}
					{@const done = open.chapter}
					<ChapterWrap chapter={done} {signedIn} busy={moving} onNext={() => wrapDone(done)} />
				{/if}
			</div>
		{/if}

		{#if gate}
			<div class="layer">
				<div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
					{#if gate === 'signup'}
						<h2 id="gate-title">The neighbors want to know you</h2>
						<p>Make a free account to carry on your story. Am Sayed and the neighbors will remember you every time you visit, and what you learn counts in your course.</p>
						<a
							class="cta"
							href="{resolve('/signup')}?next={encodeURIComponent('/neighborhood')}"
							onclick={() => noteGameSignup('neighborhood', 'gate')}>Make a free account</a
						>
					{:else}
						<h2 id="gate-title">The street's closing up for today</h2>
						<p>Om Hassan is packing up the cart. Come back tomorrow for more, or go unlimited and keep talking.</p>
						<a class="cta" href={resolve('/pricing')}>See plans</a>
					{/if}
					<button type="button" class="later" onclick={() => (gate = null)}>Keep walking around</button>
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.wrap {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1rem;
	}
	.top {
		margin-bottom: 0.6rem;
	}
	h1 {
		font-size: 1.5rem;
		font-weight: 800;
	}
	.sub {
		font-size: 0.9rem;
		opacity: 0.75;
	}
	.note {
		margin-bottom: 0.6rem;
		font-size: 0.85rem;
		opacity: 0.8;
	}
	kbd {
		font-family: inherit;
		font-size: 0.75em;
		padding: 0.05rem 0.35rem;
		border: 1px solid currentColor;
		border-radius: 3px;
	}
	.stage {
		position: relative;
		height: min(78dvh, 720px);
		min-height: 420px;
		overflow: hidden;
		border: 4px solid #5e3b20;
		border-radius: 8px;
		background: #2a211b;
		image-rendering: pixelated;
	}
	.world {
		position: absolute;
		inset: 0;
	}
	.stage.playing {
		position: fixed;
		inset: 0;
		z-index: 1000;
		height: 100dvh;
		min-height: 0;
		border: 0;
		border-radius: 0;
		background: #000;
		/* Drags on the joystick must not scroll or bounce the page. */
		touch-action: none;
		overscroll-behavior: none;
	}
	.stage:fullscreen {
		height: 100%;
	}
	.title-screen {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		padding: 1rem;
		text-align: center;
		color: #f2eadb;
		background: radial-gradient(circle at center, rgba(26, 20, 16, 0.55), rgba(26, 20, 16, 0.92));
	}
	.title-ar {
		font-size: 2.2rem;
		color: #e6b53c;
		text-shadow: 3px 3px 0 #5e3b20;
	}
	.title {
		font-size: clamp(2rem, 6vw, 3.5rem);
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #f2eadb;
		text-shadow:
			4px 4px 0 #8a5a33,
			8px 8px 0 #1a1410;
	}
	.tagline {
		max-width: 28rem;
		opacity: 0.85;
	}
	.play {
		margin-top: 0.8rem;
		padding: 0.8rem 2.6rem;
		font-size: 1.25rem;
		font-weight: 900;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #2a1f1a;
		background: #e6b53c;
		border: 4px solid #1a1410;
		border-radius: 4px;
		box-shadow: 0 6px 0 #8a5a33;
		animation: pulse 1.6s steps(2) infinite;
	}
	.play:active {
		transform: translateY(4px);
		box-shadow: 0 2px 0 #8a5a33;
	}
	.play:disabled {
		animation: none;
		opacity: 0.6;
	}
	@keyframes pulse {
		50% {
			filter: brightness(1.15);
		}
	}
	.controls {
		font-size: 0.8rem;
		opacity: 0.7;
	}
	.hud-right {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		z-index: 2;
		display: flex;
		gap: 0.35rem;
	}
	.hud-btn {
		padding: 0.3rem 0.65rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: #f2eadb;
		background: rgba(42, 33, 27, 0.92);
		border: 2px solid #8a5a33;
		border-radius: 4px;
	}
	.cover {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #f2eadb;
		background: #2a211b;
	}
	.hud-left {
		position: absolute;
		top: 0.6rem;
		left: 0.6rem;
	}
	.aside {
		position: absolute;
		left: 50%;
		top: 0.6rem;
		transform: translateX(-50%);
		max-width: 20rem;
		padding: 0.45rem 0.8rem;
		font-size: 0.85rem;
		color: #f2eadb;
		background: rgba(42, 33, 27, 0.92);
		border: 2px solid #8a5a33;
		border-radius: 4px;
	}
	.prompt {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		transform: translateX(-50%);
		padding: 0.45rem 0.8rem;
		color: #f2eadb;
		background: rgba(42, 33, 27, 0.92);
		border: 2px solid #e6b53c;
		border-radius: 4px;
		white-space: nowrap;
	}
	.talk {
		font-weight: 700;
		color: inherit;
		background: none;
		border: none;
	}
	.stick {
		position: absolute;
		left: 1rem;
		bottom: 1rem;
	}
	/* Lessons, choices and wrap-ups: a box in the middle of the screen. */
	.layer {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.8rem;
		background: rgba(26, 20, 16, 0.45);
	}
	.layer > :global(*) {
		width: min(30rem, 100%);
		max-height: 100%;
	}
	/* The notebook: lessons, overheard conversations and readings. */
	.layer.wide > :global(*) {
		width: min(42rem, 100%);
	}
	/* Conversations: a dialogue box over the map, so you still see who you're talking to. */
	.layer.dialogue {
		align-items: flex-end;
		background: linear-gradient(to top, rgba(26, 20, 16, 0.5), transparent 60%);
	}
	.layer.dialogue > :global(*) {
		width: min(46rem, 100%);
		max-height: 62%;
	}
	.gate {
		align-self: center;
		margin: 0 auto;
		padding: 1.2rem;
		color: #f2eadb;
		background: #2a211b;
		border: 3px solid #8a5a33;
		border-radius: 6px;
		text-align: center;
	}
	.gate h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: #e6b53c;
	}
	.gate p {
		margin: 0.5rem 0 1rem;
		font-size: 0.9rem;
	}
	.cta {
		display: inline-block;
		padding: 0.55rem 1rem;
		font-weight: 700;
		color: #2a1f1a;
		background: #e6b53c;
		border-radius: 4px;
	}
	.later {
		display: block;
		margin: 0.75rem auto 0;
		font-size: 0.85rem;
		color: inherit;
		opacity: 0.75;
		background: none;
		border: none;
		text-decoration: underline;
	}
	@media (max-width: 640px) {
		.wrap {
			padding: 0.5rem;
		}
		.stage {
			height: calc(100dvh - 9rem);
		}
		.layer {
			padding: 0.4rem;
		}
		.layer.dialogue > :global(*) {
			max-height: 72%;
		}
	}
</style>
