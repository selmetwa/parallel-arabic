<!--
	A tiny hands-on version of what the app does for one challenge, on the
	onboarding help screen. Every demo uses a first-day word (أهلاً, شكراً, كبير)
	so it makes sense before they know any Arabic.
-->
<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import type { ChallengeId } from '$lib/constants/onboarding-questions';
	import type { Dialect } from '$lib/types';

	interface Props {
		id: ChallengeId;
		dialect: Dialect;
	}

	let { id, dialect }: Props = $props();

	// ── Understanding people: tap a word to see what it means ──
	const PHRASE = [
		{ arabic: 'أهلاً', translit: 'ahlan', english: 'hello' },
		{ arabic: 'وسهلاً', translit: 'wa sahlan', english: 'and welcome' }
	];
	let tapped = $state<number[]>([]);

	// ── Speaking: answer the tutor ──
	const REPLIES = [
		{ arabic: 'أهلاً', translit: 'ahlan', english: 'Hi', right: true },
		{ arabic: 'شكراً', translit: 'shukran', english: 'Thank you', right: false }
	];
	let reply = $state<(typeof REPLIES)[number] | null>(null);

	// ── Where to start: a three-lesson path ──
	const PATH = [
		{ arabic: 'أهلاً', english: 'Hello' },
		{ arabic: 'شكراً', english: 'Thank you' },
		{ arabic: 'كبير', english: 'Big' }
	];
	let lessonsDone = $state(0);

	// ── Staying motivated: quests, XP and the weekly leaderboard ──
	const QUESTS = ['Learn 1 word', 'Play 1 game', 'Review 5 words'];
	const XP_PER_QUEST = 10;
	let questsDone = $state<number[]>([]);
	let xp = $derived(questsDone.length * XP_PER_QUEST);
	let board = $derived(
		[
			{ name: 'Layla', xp: 25 },
			{ name: 'You', xp },
			{ name: 'Omar', xp: 15 }
		].sort((a, b) => b.xp - a.xp)
	);

	// ── Grammar: the feminine ending ──
	/** How كبير / كبيرة sound in each dialect (Levantine ends the feminine in -e). */
	const KBEER: Record<string, [string, string]> = {
		fusha: ['kabeer', 'kabeera'],
		'egyptian-arabic': ['kebeer', 'kebeera'],
		levantine: ['kbeer', 'kbeere'],
		darija: ['kbir', 'kbira']
	};
	let feminine = $state(false);
	let kbeer = $derived(KBEER[dialect] ?? ['kbeer', 'kbeera']);

	// ── Remembering words: a review card ──
	const RATINGS = [
		{ label: 'Again', next: 'in 10 minutes' },
		{ label: 'Good', next: 'in 3 days' },
		{ label: 'Easy', next: 'next week' }
	];
	let flipped = $state(false);
	let rated = $state<(typeof RATINGS)[number] | null>(null);
</script>

<div class="demo">
	{#if id === 'listening'}
		<p class="hint">Tap each word</p>
		<div class="flex flex-row-reverse justify-center gap-2" dir="rtl">
			{#each PHRASE as word, i (i)}
				<button
					type="button"
					class="word"
					class:is-on={tapped.includes(i)}
					onclick={() => (tapped = tapped.includes(i) ? tapped : [...tapped, i])}
				>
					<span class="font-arabic text-2xl font-bold" lang="ar">{word.arabic}</span>
					{#if tapped.includes(i)}
						<span class="gloss" dir="ltr" in:fly={{ y: 6, duration: 200 }}>
							<i>{word.translit}</i>
							{word.english}
						</span>
					{/if}
				</button>
			{/each}
		</div>
		<div class="mt-2 flex justify-center">
			<AudioButton text="أهلاً وسهلاً" {dialect} bypassPaywall className="listen">▶ Listen</AudioButton>
		</div>
	{:else if id === 'speaking'}
		<div class="bubble tutor">
			<span class="font-arabic text-xl font-bold" lang="ar">أهلاً!</span>
			<span class="sub"><i>ahlan</i> · Hi!</span>
		</div>
		{#if reply}
			<div class="bubble you" in:fly={{ x: 10, duration: 200 }}>
				<span class="font-arabic text-xl font-bold" lang="ar">{reply.arabic}</span>
				<span class="sub"><i>{reply.translit}</i> · {reply.english}</span>
			</div>
			<div class="bubble tutor" in:fly={{ y: 6, duration: 200, delay: 250 }}>
				{#if reply.right}
					<span class="font-arabic text-xl font-bold" lang="ar">ممتاز! 👏</span>
					<span class="sub"><i>mumtaaz</i> · Excellent!</span>
				{:else}
					<span class="sub">Close! شكراً means “thank you”. To say hi back, try أهلاً.</span>
				{/if}
			</div>
			{#if !reply.right}
				<button type="button" class="again" onclick={() => (reply = null)}>Try again</button>
			{/if}
		{:else}
			<p class="hint mt-2">Answer the tutor</p>
			<div class="flex justify-center gap-2">
				{#each REPLIES as option (option.arabic)}
					<button type="button" class="chip" onclick={() => (reply = option)}>
						<span class="font-arabic text-lg font-bold" lang="ar">{option.arabic}</span>
					</button>
				{/each}
			</div>
		{/if}
	{:else if id === 'where_to_start'}
		<p class="hint">{lessonsDone < PATH.length ? 'Tap the next lesson' : 'Lesson by lesson ✓'}</p>
		<div class="flex flex-col items-center gap-1.5">
			{#each PATH as lesson, i (i)}
				{@const state = i < lessonsDone ? 'done' : i === lessonsDone ? 'next' : 'locked'}
				<button
					type="button"
					class="node is-{state}"
					disabled={state !== 'next'}
					onclick={() => lessonsDone++}
				>
					<span class="dot">{state === 'done' ? '✓' : state === 'locked' ? '🔒' : i + 1}</span>
					<span class="font-arabic text-lg font-bold" lang="ar">{lesson.arabic}</span>
					<span class="text-xs text-text-200">{lesson.english}</span>
				</button>
			{/each}
		</div>
	{:else if id === 'motivation'}
		<div class="mb-2 flex justify-center gap-3 text-sm font-bold text-text-300">
			<span>⚡ {xp} XP</span>
			<span>🔥 {questsDone.length ? 1 : 0} day</span>
		</div>
		<div class="flex flex-col gap-1">
			{#each QUESTS as quest, i (i)}
				<button
					type="button"
					class="quest"
					class:is-done={questsDone.includes(i)}
					onclick={() => (questsDone = questsDone.includes(i) ? questsDone : [...questsDone, i])}
				>
					<span class="check">{questsDone.includes(i) ? '✓' : ''}</span>
					<span class="flex-1 text-left">{quest}</span>
					<span class="text-xs font-bold text-amber-600">+{XP_PER_QUEST} XP</span>
				</button>
			{/each}
		</div>
		<div class="board">
			<span class="text-xs font-bold text-text-200">🏆 This week</span>
			{#each board as row, i (row.name)}
				<span class="board-row" class:is-you={row.name === 'You'}>
					<span>#{i + 1} {row.name}</span>
					<span>{row.xp} XP</span>
				</span>
			{/each}
		</div>
	{:else if id === 'grammar'}
		<p class="hint">Who is big?</p>
		<div class="flex justify-center gap-2">
			<button type="button" class="chip" class:is-on={!feminine} onclick={() => (feminine = false)}>He</button>
			<button type="button" class="chip" class:is-on={feminine} onclick={() => (feminine = true)}>She</button>
		</div>
		<p class="font-arabic mt-3 text-center text-4xl font-bold text-text-300" dir="rtl" lang="ar">
			كبير{#if feminine}<span class="text-emerald-600" in:fade={{ duration: 200 }}>ة</span>{/if}
		</p>
		<p class="text-center text-sm text-text-200">
			<i>{feminine ? kbeer[1] : kbeer[0]}</i> · big
		</p>
		<p class="mt-1 text-center text-xs text-text-200">
			{feminine ? 'She: add ة to the end' : 'Now switch to She'}
		</p>
	{:else if id === 'vocabulary'}
		<button type="button" class="card" onclick={() => (flipped = true)} disabled={flipped}>
			<span class="font-arabic text-3xl font-bold text-text-300" lang="ar">شكراً</span>
			{#if flipped}
				<span class="text-sm text-text-200" in:fade={{ duration: 200 }}><i>shukran</i> · Thank you</span>
			{:else}
				<span class="text-xs text-text-200">Tap to see the meaning</span>
			{/if}
		</button>
		{#if flipped && !rated}
			<p class="hint mt-2">How well did you know it?</p>
			<div class="flex justify-center gap-2">
				{#each RATINGS as rating (rating.label)}
					<button type="button" class="chip" onclick={() => (rated = rating)}>{rating.label}</button>
				{/each}
			</div>
		{:else if rated}
			<p class="mt-3 text-center text-sm text-text-300" in:fly={{ y: 6, duration: 200 }}>
				See you again <b>{rated.next}</b>, right before you'd forget it.
			</p>
		{/if}
	{/if}
</div>

<style>
	.demo {
		border-radius: 0.8rem;
		background: var(--tile2);
		border: 1px solid var(--tile5);
		padding: 0.9rem;
		margin-bottom: 0.4rem;
		min-height: 11rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.hint {
		text-align: center;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--text2);
		margin-bottom: 0.5rem;
	}

	.word,
	.chip,
	.node,
	.quest,
	.card {
		border: 2px solid var(--tile5);
		background: var(--tile3);
		border-bottom-width: 4px;
		border-radius: 0.8rem;
		color: var(--text1);
		transition:
			transform 0.1s,
			border-color 0.15s;
	}

	.word:active,
	.chip:active,
	.node:not(:disabled):active,
	.quest:active,
	.card:not(:disabled):active {
		transform: translateY(2px);
		border-bottom-width: 2px;
	}

	.word {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.4rem 0.8rem;
		min-width: 5.5rem;
	}

	.word.is-on,
	.chip.is-on {
		border-color: #22c55e;
	}

	.gloss {
		display: flex;
		flex-direction: column;
		font-size: 0.75rem;
		color: var(--text2);
	}

	:global(.listen) {
		font-size: 0.8rem;
		font-weight: 600;
		padding: 0.25rem 0.6rem !important;
		color: var(--text1);
	}

	.chip {
		padding: 0.35rem 0.9rem;
		font-weight: 600;
		font-size: 0.9rem;
	}

	.bubble {
		display: flex;
		flex-direction: column;
		max-width: 85%;
		padding: 0.4rem 0.75rem;
		border-radius: 0.9rem;
		margin-bottom: 0.4rem;
		color: var(--text1);
	}

	.bubble.tutor {
		align-self: flex-start;
		background: var(--tile4);
	}

	.bubble.you {
		align-self: flex-end;
		align-items: flex-end;
		background: rgb(34 197 94 / 0.18);
	}

	.sub {
		font-size: 0.78rem;
		color: var(--text2);
	}

	.again {
		align-self: center;
		font-size: 0.8rem;
		text-decoration: underline;
		color: var(--text2);
	}

	.node {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		width: 100%;
		max-width: 15rem;
		padding: 0.3rem 0.7rem;
	}

	.node.is-locked {
		opacity: 0.5;
	}

	.node.is-next {
		border-color: #22c55e;
	}

	.dot {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 700;
		background: var(--tile5);
	}

	.node.is-done .dot {
		background: #22c55e;
		color: white;
	}

	.quest {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.3rem 0.6rem;
		font-size: 0.85rem;
	}

	.check {
		display: grid;
		place-items: center;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 0.3rem;
		border: 2px solid var(--tile5);
		font-size: 0.7rem;
		font-weight: 700;
	}

	.quest.is-done .check {
		background: #22c55e;
		border-color: #22c55e;
		color: white;
	}

	.quest.is-done span:nth-child(2) {
		text-decoration: line-through;
		color: var(--text2);
	}

	.board {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		margin-top: 0.6rem;
	}

	.board-row {
		display: flex;
		justify-content: space-between;
		font-size: 0.8rem;
		padding: 0.1rem 0.5rem;
		border-radius: 0.4rem;
		color: var(--text2);
	}

	.board-row.is-you {
		background: rgb(34 197 94 / 0.18);
		color: var(--text1);
		font-weight: 700;
	}

	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 100%;
		padding: 0.9rem;
	}
</style>
