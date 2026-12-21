<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { arabicFor } from '$lib/stores/tashkeel.svelte';
	import SpeakAnswer from '$lib/components/games/SpeakAnswer.svelte';
	import { CAST } from '$lib/neighborhood/cast';
	import { learnClip, lifelineClip, playClip, stopClip } from '$lib/neighborhood/audio';
	import { LIFELINES } from '$lib/neighborhood/lifelines';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import type { Chapter } from '$lib/neighborhood/story/types';
	import Panel from './Panel.svelte';

	interface Props {
		chapter: Chapter;
		onDone: () => void;
		onLeave: () => void;
	}

	let { chapter, onDone, onLeave }: Props = $props();

	type Card = { arabic: string; transliteration: string; english: string; audio: string; lifeline?: boolean };

	// Chapter 0 also teaches the lifelines: the phrases that get you unstuck.
	const cards: Card[] = untrack(() => [
		...chapter.learn.map((p) => ({ ...p, audio: learnClip(chapter.id, p.id) })),
		...(chapter.number === 0
			? LIFELINES.map((l) => ({ ...l, audio: lifelineClip(l.id), lifeline: true }))
			: [])
	]);
	const first = untrack(() => chapter.scenes[0]);
	const dialect = NEIGHBORHOOD_DIALECT;

	let index = $state(0);
	let said = $state<Set<number>>(new Set());
	let micOff = $state(false);
	let heard = $state('');

	const card = $derived(cards[index]);
	const last = $derived(index === cards.length);

	onMount(() => {
		play();
		return stopClip;
	});

	function play() {
		if (cards[index]) playClip(cards[index].audio, chapter.support.slow ? 0.85 : 1);
	}

	function go(next: number) {
		index = next;
		heard = '';
		play();
	}

	function onResult(i: number, text: string) {
		heard = text;
		if (i === 0) said = new Set([...said, index]);
	}
</script>

<Panel title="{chapter.number}. {chapter.title}" subtitle="Before you go: {cards.length} phrases">
	{#snippet actions()}
		<button type="button" class="nb-btn" onclick={onLeave}>Later</button>
	{/snippet}

	{#if !last}
		<p class="nb-note">{index + 1} of {cards.length}{card.lifeline ? ' · a lifeline: say it whenever you are stuck' : ''}</p>
		<div class="card">
			<button type="button" class="phrase" onclick={play} aria-label="Hear it again">
				<span class="nb-arabic big" lang="ar" dir="rtl">{arabicFor(card.arabic, card.transliteration, dialect)}</span>
				<span class="nb-translit">{card.transliteration}</span>
				<span class="nb-english">{card.english}</span>
				<span class="replay" aria-hidden="true">▶ Hear it</span>
			</button>

			{#if !micOff}
				{#key index}
					<div class="say">
						<p>Now say it:</p>
						<SpeakAnswer
							targets={[card.arabic]}
							{dialect}
							{onResult}
							onUnavailable={() => (micOff = true)}
						/>
						{#if said.has(index)}
							<p class="ok">✓ Spot on!</p>
						{:else if heard}
							<p class="nb-problem">Heard "{heard}". Try once more, or move on.</p>
						{/if}
					</div>
				{/key}
			{/if}
		</div>

		<div class="nav">
			<button type="button" class="nb-btn" disabled={index === 0} onclick={() => go(index - 1)}>Back</button>
			<button type="button" class="nb-primary" onclick={() => go(index + 1)}>
				{index + 1 === cards.length ? 'Done' : 'Next'}
			</button>
		</div>
	{:else}
		<div class="ready">
			<p class="nb-goals-title">Ready.</p>
			<p>{first.brief}. Look for the "!" over {CAST[first.characterId].name}.</p>
			<p class="nb-note">You learned {cards.length} phrases. They'll go in your review once the chapter is done.</p>
		</div>
		<div class="nav">
			<button type="button" class="nb-btn" onclick={() => go(0)}>Go over them again</button>
			<button type="button" class="nb-primary" onclick={onDone}>Let's go</button>
		</div>
	{/if}
</Panel>

<style>
	.card {
		display: grid;
		gap: 0.75rem;
	}
	.phrase {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 1rem;
		color: #2a1f1a;
		background: #f2eadb;
		border: none;
		border-radius: 6px;
		text-align: center;
	}
	.big {
		font-size: 2rem;
	}
	.replay {
		margin-top: 0.3rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: #8a5a33;
	}
	.say {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		font-size: 0.85rem;
	}
	.ok {
		color: #9fdc8c;
		font-weight: 700;
	}
	.nav {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.ready {
		display: grid;
		gap: 0.5rem;
		padding: 0.5rem 0;
	}
</style>
