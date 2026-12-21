<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { arabicFor } from '$lib/stores/tashkeel.svelte';
	import SpeakAnswer from '$lib/components/games/SpeakAnswer.svelte';
	import { trackEvent } from '$lib/analytics';
	import { playArabic, stopArabic } from '$lib/helpers/play-arabic';
	import type { Gender } from '$lib/neighborhood/chapters';
	import {
		createScenarioState,
		currentTurn,
		hintedLine,
		reply,
		scenarioDone
	} from '$lib/games/room-hunt/scenarios/scenario';
	import { CAST } from '$lib/neighborhood/cast';
	import { playClip, reactionClip, scriptClip, stopClip } from '$lib/neighborhood/audio';
	import { SCRIPTED_REACTION, type Lifeline } from '$lib/neighborhood/lifelines';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import type { Chapter, ScriptedScene } from '$lib/neighborhood/story/types';
	import LifelineBar from './LifelineBar.svelte';
	import Panel from './Panel.svelte';

	interface Props {
		chapter: Chapter;
		scene: ScriptedScene;
		onDone: (stats: { hints: number; lifelines: number }) => void;
		onLeave: () => void;
		/** Speak lines with TTS: for scenes built from the course, which have no recorded clips. */
		tts?: boolean;
		/** The feminine lines, where a script has them, for a woman player. */
		gender?: Gender;
	}

	let { chapter, scene, onDone, onLeave, tts = false, gender = null }: Props = $props();

	type Said = { id: string; who: 'npc' | 'you'; english: boolean };

	const script = untrack(() => scene.script);
	const support = untrack(() => chapter.support);
	const character = untrack(() => CAST[scene.characterId]);
	const rate = support.slow ? 0.85 : 1;
	const dialect = NEIGHBORHOOD_DIALECT;

	const progress = $state(createScenarioState());
	let said = $state<Said[]>([]);
	let busy = $state(true);
	let wrong = $state<string | null>(null);
	let showTranslit = $state(untrack(() => support.translit === 'shown'));
	let micOff = $state(false);
	let misheard = $state<string | null>(null);
	let hints = 0;
	let lifelines = 0;
	let linesEl = $state<HTMLDivElement | null>(null);

	const turn = $derived(currentTurn(script, progress));
	const hint = $derived(hintedLine(script, progress));
	/** The turn's replies, shuffled once per turn so the right one isn't always first. */
	const choices = $derived(turn ? shuffle(turn.choices.map((c) => c.line)) : []);
	const finished = $derived(scenarioDone(script, progress));

	$effect(() => {
		void said.length;
		const el = linesEl;
		if (el) requestAnimationFrame(() => (el.scrollTop = el.scrollHeight));
	});

	onMount(() => {
		trackEvent('neighborhood_scene_started', { chapter: chapter.id, mode: 'scripted' });
		npcSays(currentTurn(script, progress)!.npc);
		return () => {
			stopClip();
			stopArabic();
		};
	});

	/** Plays a line: its recorded clip, or TTS for course scenes. */
	function play(id: string, speed = rate): Promise<void> {
		return tts ? playArabic(text(id).arabic, dialect).catch(() => {}) : playClip(scriptClip(script.id, id), speed);
	}

	function shuffle(lines: string[]): string[] {
		const out = [...lines];
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	}

	const text = (id: string) => {
		const t = script.text[id];
		return gender === 'f' && t.fem ? t.fem : t;
	};
	const english = (id: string) => {
		const fem = script.text[id].fem;
		return gender === 'f' && fem ? fem.english : script.lines[id].english;
	};

	async function npcSays(id: string, speed = rate) {
		busy = true;
		said.push({ id, who: 'npc', english: support.english === 'shown' });
		await play(id, speed);
		busy = false;
	}

	async function pick(line: string) {
		if (busy || !turn) return;
		busy = true;
		wrong = null;
		misheard = null;
		said.push({ id: line, who: 'you', english: support.english === 'shown' });
		await play(line);
		const result = reply(script, progress, line);
		if (result.result !== 'ok') {
			wrong = line;
			if (result.result === 'hint') hints++;
			await npcSays('sorry');
			return;
		}
		if (result.reply) await npcSays(result.reply);
		const next = currentTurn(script, progress);
		if (next) await npcSays(next.npc);
		else {
			busy = false;
			trackEvent('neighborhood_scene_done', { chapter: chapter.id, mode: 'scripted', hints, lifelines });
		}
	}

	/** Handled here, no model: hear it again, slower, or see the English. */
	async function useLifeline(l: Lifeline) {
		if (busy || !turn) return;
		lifelines++;
		trackEvent('neighborhood_lifeline_used', { phrase: l.id, chapter: chapter.id, mode: 'scripted' });
		const last = said.findLast((s) => s.who === 'npc');
		if (!last) return;
		busy = true;
		if (l.id === 'english' || l.id === 'what-means') {
			last.english = true;
			busy = false;
			return;
		}
		await (tts ? playArabic(SCRIPTED_REACTION.arabic, dialect).catch(() => {}) : playClip(reactionClip(character.id), rate));
		if (l.id === 'dont-understand') {
			last.english = true;
			// Same as two misses: mark a right answer.
			progress.misses = Math.max(progress.misses, 2);
		}
		await play(last.id, l.id === 'slower' ? 0.75 : rate);
		busy = false;
	}

	/** Said out loud instead of tapped: the reply it sounded closest to counts. */
	function heard(index: number, text: string) {
		misheard = index < 0 ? text : null;
		if (index >= 0) pick(choices[index]);
	}

	function onKey(e: KeyboardEvent) {
		const n = Number(e.key);
		if (n >= 1 && n <= choices.length) pick(choices[n - 1]);
	}
</script>

<svelte:window onkeydown={onKey} />

<Panel title={character.name} titleArabic={character.nameArabic} subtitle={character.role}>
	{#snippet actions()}
		<button
			type="button"
			class="nb-btn"
			class:on={showTranslit}
			onclick={() => (showTranslit = !showTranslit)}
			aria-pressed={showTranslit}>Aa</button
		>
		<button type="button" class="nb-btn" onclick={onLeave}>Leave</button>
	{/snippet}

	<div class="nb-lines" bind:this={linesEl} aria-live="polite">
		{#each said as s, i (i)}
			<div class="nb-line {s.who === 'npc' ? 'npc' : 'you'}">
				<span class="nb-arabic" lang="ar" dir="rtl">{arabicFor(text(s.id).arabic, text(s.id).transliteration, dialect)}</span>
				{#if showTranslit}<span class="nb-translit">{text(s.id).transliteration}</span>{/if}
				{#if s.english}
					<span class="nb-english">{english(s.id)}</span>
				{/if}
				<span class="tools">
					<button type="button" class="tool" onclick={() => play(s.id)}>▶ Again</button>
					{#if !s.english && support.english === 'tap'}
						<button type="button" class="tool" onclick={() => (s.english = true)}>English</button>
					{/if}
				</span>
			</div>
		{/each}
	</div>

	{#if finished}
		<div class="nb-goals">
			<p class="nb-goals-title">✓ Done!</p>
			<p>{scene.brief}.</p>
		</div>
		<button type="button" class="nb-primary" onclick={() => onDone({ hints, lifelines })}>Carry on</button>
	{:else}
		{#if wrong}
			<p class="nb-problem">{character.name} didn't follow that. Try another reply{hint ? ': the marked one fits.' : '.'}</p>
		{/if}
		<div class="nb-replies">
			{#each choices as line, i (line)}
				<button
					type="button"
					class="nb-reply"
					class:hint={line === hint}
					class:wrong={line === wrong}
					disabled={busy}
					onclick={() => pick(line)}
				>
					<kbd>{i + 1}</kbd>
					<span class="nb-reply-text">
						<span class="nb-arabic" lang="ar" dir="rtl">{arabicFor(text(line).arabic, text(line).transliteration, dialect)}</span>
						{#if showTranslit}<span class="nb-translit">{text(line).transliteration}</span>{/if}
						{#if support.english !== 'hidden' || line === hint}<span class="nb-english">{english(line)}</span>{/if}
					</span>
				</button>
			{/each}
		</div>
		{#if !micOff}
			<div class="speak">
				<span>Or say it:</span>
				{#key turn?.id}
					<SpeakAnswer
						targets={choices.map((l) => text(l).arabic)}
						{dialect}
						compact
						onResult={heard}
						onUnavailable={() => (micOff = true)}
					/>
				{/key}
				{#if misheard}<span class="nb-problem">Heard "{misheard}". Try again, or tap a reply.</span>{/if}
			</div>
		{/if}
		<LifelineBar disabled={busy} {gender} onPick={useLifeline} />
	{/if}
</Panel>

<style>
	.speak {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		font-size: 0.85rem;
	}
	.nb-line {
		display: flex;
		flex-direction: column;
	}
	.tools {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.15rem;
	}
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
</style>
