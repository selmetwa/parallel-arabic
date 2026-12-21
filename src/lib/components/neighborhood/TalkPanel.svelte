<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { arabicFor } from '$lib/stores/tashkeel.svelte';
	import { trackEvent } from '$lib/analytics';
	import { awardGameXp } from '$lib/games/game-xp';
	import { CAST, type CharacterId } from '$lib/neighborhood/cast';
	import { sceneKey, type WorldState } from '$lib/neighborhood/chapters';
	import type { Lifeline } from '$lib/neighborhood/lifelines';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import type { Chapter, Support, TalkScene } from '$lib/neighborhood/story/types';
	import LifelineBar from './LifelineBar.svelte';
	import Panel from './Panel.svelte';

	interface Props {
		characterId: CharacterId;
		world: WorldState;
		/** The story scene being played; none when the player just drops by. */
		chapter?: Chapter;
		sceneIndex?: number;
		/** Where that scene is in the chapter's beats: its goals are kept under it. */
		beat?: number;
		/** What this character remembers; only sent when the server doesn't keep it. */
		facts: string[];
		/** The server keeps the world and memories (signed in, tables in place). */
		persisted: boolean;
		signedIn: boolean;
		onWorld: (world: WorldState) => void;
		onLimit: (kind: 'signup' | 'daily') => void;
		/** Closing passes the conversation, for the character to remember. */
		onClose: (conversation: Turn[]) => void;
		/** The scene's goals are all done and the player carries on. */
		onDone?: (stats: { lifelines: number }) => void;
	}

	type Turn = { role: 'user' | 'assistant'; content: string };
	type Line = { arabic: string; transliteration?: string; english?: string };
	type Said = Line & { who: 'npc' | 'you'; showEnglish: boolean };

	let { characterId, world, chapter, sceneIndex = 0, beat = 0, facts, persisted, signedIn, onWorld, onLimit, onClose, onDone }: Props =
		$props();

	/** Dropping by: a little help, nothing hidden. */
	const HANG_OUT: Support = { english: 'tap', translit: 'shown', suggestions: 'shown', slow: false };

	const character = untrack(() => CAST[characterId]);
	const scene = untrack(() => chapter?.scenes[sceneIndex] as TalkScene | undefined);
	const key = untrack(() => (chapter ? sceneKey(chapter.id, beat) : ''));
	const support = untrack(() => chapter?.support ?? HANG_OUT);
	const rate = support.slow ? 0.85 : 1;
	const dialect = NEIGHBORHOOD_DIALECT;

	let said = $state<Said[]>([]);
	let history: Turn[] = [];
	let suggestions = $state<Line[]>([]);
	let helpOpen = $state(untrack(() => support.suggestions === 'shown'));
	let loading = $state(false);
	let problem = $state<string | null>(null);
	let showTranslit = $state(untrack(() => support.translit === 'shown'));
	let recording = $state(false);
	let transcribing = $state(false);
	let turnsLeft = $state<number | null>(null);
	let finished = $state(false);
	let lifelines = 0;

	const goalsDone = $derived(scene ? (world.goals[key] ?? []) : []);

	let audio: HTMLAudioElement | null = null;
	let recorder: MediaRecorder | null = null;
	let chunks: Blob[] = [];
	let closed = false;
	let linesEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		void said.length;
		void loading;
		const el = linesEl;
		if (el) requestAnimationFrame(() => (el.scrollTop = el.scrollHeight));
	});

	onMount(() => {
		trackEvent('neighborhood_talk_started', { character: characterId, chapter: chapter?.id ?? null, mode: scene?.mode ?? 'hang-out' });
		talk(null);
		return () => {
			closed = true;
			audio?.pause();
			recorder?.stream.getTracks().forEach((t) => t.stop());
		};
	});

	function play(base64: string | null, speed = rate) {
		if (!base64 || closed) return;
		audio?.pause();
		audio = new Audio(`data:audio/mpeg;base64,${base64}`);
		audio.playbackRate = speed;
		audio.play().catch(() => {});
	}

	async function talk(message: Line | null, lifeline?: Lifeline) {
		loading = true;
		problem = null;
		suggestions = [];
		helpOpen = support.suggestions === 'shown';
		if (message) said.push({ who: 'you', ...message, showEnglish: support.english === 'shown' });
		try {
			const res = await fetch('/api/neighborhood/talk', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					characterId,
					message: message?.arabic ?? null,
					conversation: history,
					...(chapter ? { chapterId: chapter.id, beat } : {}),
					...(lifeline ? { lifeline: lifeline.id } : {}),
					...(persisted ? {} : { world, facts })
				})
			});
			if (res.status === 429) {
				const { limit } = await res.json().catch(() => ({ limit: 'daily' }));
				trackEvent('neighborhood_gate_shown', { kind: limit, character: characterId, chapter: chapter?.id ?? null });
				onLimit(limit === 'signup' ? 'signup' : 'daily');
				return;
			}
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data.message || `${character.name} didn't catch that. Try again.`);
			}
			const data = await res.json();
			if (closed) return;
			if (message) history.push({ role: 'user', content: message.arabic });
			history.push({ role: 'assistant', content: data.arabic });
			said.push({
				who: 'npc',
				arabic: data.arabic,
				english: data.english,
				transliteration: data.transliteration,
				// Asking for help shows the help.
				showEnglish: support.english === 'shown' || !!lifeline
			});
			suggestions = data.suggestions ?? [];
			turnsLeft = data.turnsLeft ?? null;

			const before = scene ? (world.goals[key] ?? []).length : 0;
			onWorld(data.world);
			const after = scene ? (data.world.goals?.[key] ?? []).length : 0;
			if (signedIn) for (let i = before; i < after; i++) awardGameXp();
			if (data.finished) {
				finished = true;
				trackEvent('neighborhood_scene_done', { chapter: chapter?.id, mode: scene?.mode, lifelines });
			}
			play(data.audio, lifeline?.id === 'slower' ? 0.75 : rate);
		} catch (e) {
			// Let them try the same line again.
			if (message) said.pop();
			problem = e instanceof Error ? e.message : 'Something went wrong.';
		} finally {
			loading = false;
		}
	}

	function useLifeline(l: Lifeline) {
		lifelines++;
		trackEvent('neighborhood_lifeline_used', { phrase: l.id, chapter: chapter?.id ?? null, mode: scene?.mode ?? 'hang-out' });
		talk({ arabic: l.arabic, transliteration: l.transliteration, english: l.english }, l);
	}

	async function toggleMic() {
		if (recording) {
			recorder?.stop();
			recording = false;
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			recorder = new MediaRecorder(stream);
			chunks = [];
			recorder.ondataavailable = (e) => {
				if (e.data.size > 0) chunks.push(e.data);
			};
			recorder.onstop = async () => {
				stream.getTracks().forEach((t) => t.stop());
				const blob = new Blob(chunks, { type: 'audio/webm' });
				if (blob.size < 1000 || closed) return;
				transcribing = true;
				try {
					const fd = new FormData();
					fd.append('audio', new File([blob], 'recording.webm', { type: 'audio/webm' }));
					fd.append('dialect', dialect);
					fd.append('language', 'ar');
					const r = await fetch('/api/speech-to-text', { method: 'POST', body: fd });
					const text = ((await r.json()).text || '').trim();
					transcribing = false;
					if (text) await talk({ arabic: text });
					else problem = "Didn't catch that. Try again, or tap a reply.";
				} catch {
					problem = "Couldn't hear that. Try again, or tap a reply.";
				} finally {
					transcribing = false;
				}
			};
			recorder.start();
			recording = true;
		} catch {
			problem = 'The microphone is off. You can tap a reply instead.';
		}
	}

	function leave() {
		closed = true;
		audio?.pause();
		onClose(history);
	}

	function carryOn() {
		closed = true;
		audio?.pause();
		onClose(history);
		onDone?.({ lifelines });
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') leave();
		const n = Number(e.key);
		if (!loading && helpOpen && n >= 1 && n <= suggestions.length) talk(suggestions[n - 1]);
	}
</script>

<svelte:window onkeydown={onKeydown} />

<Panel title={character.name} titleArabic={character.nameArabic} subtitle={character.role}>
	{#snippet actions()}
		<button type="button" class="nb-btn" class:on={showTranslit} aria-pressed={showTranslit} onclick={() => (showTranslit = !showTranslit)}>Aa</button>
		<button type="button" class="nb-btn" onclick={leave}>Leave <kbd>Esc</kbd></button>
	{/snippet}

	{#if scene}
		<div class="nb-goals">
			<p class="nb-goals-title">{finished ? '✓ Done: ' : ''}{scene.brief}</p>
			<ul aria-label="Goals">
				{#each scene.goals as goal, i (i)}
					<li class:done={goalsDone.includes(i)}>
						<span aria-hidden="true">{goalsDone.includes(i) ? '✓' : '○'}</span>
						{goal}{#if goalsDone.includes(i)}<span class="sr-only"> (done)</span>{/if}
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<div class="nb-lines" bind:this={linesEl} aria-live="polite">
		{#each said as line, i (i)}
			<div class="nb-line {line.who}">
				<p class="nb-arabic" lang="ar" dir="rtl">{arabicFor(line.arabic, line.transliteration, dialect)}</p>
				{#if showTranslit && line.transliteration}<p class="nb-translit">{line.transliteration}</p>{/if}
				{#if line.english && line.showEnglish}
					<p class="nb-english">{line.english}</p>
				{:else if line.english && support.english === 'tap'}
					<button type="button" class="tool" onclick={() => (line.showEnglish = true)}>English</button>
				{/if}
			</div>
		{/each}
		{#if loading}
			<div class="nb-line npc typing" aria-label="{character.name} is talking"><span></span><span></span><span></span></div>
		{/if}
	</div>

	{#if problem}<p class="nb-problem" role="alert">{problem}</p>{/if}

	{#if finished && onDone}
		<button type="button" class="nb-primary" onclick={carryOn}>Carry on</button>
	{:else}
		<div class="nb-replies">
			{#if helpOpen}
				{#each suggestions as s, i (i)}
					<button type="button" class="nb-reply" disabled={loading} onclick={() => talk(s)}>
						<kbd aria-hidden="true">{i + 1}</kbd>
						<span class="nb-reply-text">
							<span class="nb-arabic" lang="ar" dir="rtl">{arabicFor(s.arabic, s.transliteration, dialect)}</span>
							{#if showTranslit}<span class="nb-translit">{s.transliteration}</span>{/if}
							{#if support.english !== 'hidden'}<span class="nb-english">{s.english}</span>{/if}
						</span>
					</button>
				{/each}
			{:else if support.suggestions === 'help' && suggestions.length}
				<button type="button" class="nb-btn" onclick={() => (helpOpen = true)}>Help: show me some replies</button>
			{/if}
			<button
				type="button"
				class="mic"
				class:recording
				disabled={loading || transcribing}
				aria-pressed={recording}
				onclick={toggleMic}
			>
				{transcribing ? 'Listening…' : recording ? 'Stop' : 'Say it yourself'}
			</button>
		</div>
		<LifelineBar disabled={loading} gender={world.gender} onPick={useLifeline} />
	{/if}

	{#if turnsLeft !== null && turnsLeft <= 5}
		<p class="nb-note">{turnsLeft} {turnsLeft === 1 ? 'reply' : 'replies'} left {signedIn ? 'today' : 'before you sign up'}</p>
	{/if}
</Panel>

<style>
	.tool {
		padding: 0;
		font-size: 0.7rem;
		font-weight: 700;
		color: inherit;
		opacity: 0.6;
		background: none;
		border: none;
		text-decoration: underline;
	}
	.typing {
		display: flex;
		gap: 0.3rem;
	}
	.typing span {
		width: 0.45rem;
		height: 0.45rem;
		background: #8a6440;
		border-radius: 1px;
		animation: blink 1s infinite steps(2);
	}
	.typing span:nth-child(2) {
		animation-delay: 0.2s;
	}
	.typing span:nth-child(3) {
		animation-delay: 0.4s;
	}
	@keyframes blink {
		50% {
			opacity: 0.2;
		}
	}
	.mic {
		padding: 0.5rem;
		font-weight: 600;
		color: inherit;
		background: #8a5a33;
		border: 2px solid #5e3b20;
		border-radius: 4px;
	}
	.mic.recording {
		background: #c2453a;
	}
	.mic:disabled {
		opacity: 0.5;
	}
</style>
