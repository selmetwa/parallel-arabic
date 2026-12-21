<script lang="ts">
	import { CAST } from '$lib/neighborhood/cast';
	import {
		CHAPTERS,
		beatDone,
		beatsOf,
		chapterDone,
		currentBeat,
		currentChapter,
		storyFinished,
		type WorldState
	} from '$lib/neighborhood/chapters';
	import { walkedTo } from '$lib/neighborhood/story/types';

	interface Props {
		world: WorldState;
		/** Start the next chapter, or pick up the one in play. */
		onGo: () => void;
	}

	let { world, onGo }: Props = $props();

	let open = $state(true);
	const chapter = $derived(currentChapter(world));
	const playing = $derived(world.story.chapter !== null);
	const doneCount = $derived(CHAPTERS.filter((c) => chapterDone(world, c.id)).length);
	const beats = $derived(chapter && playing ? beatsOf(chapter) : []);
	const beat = $derived(currentBeat(world));
	/** Someone to walk up to: started by talking to them, not from here. */
	const walkTo = $derived(
		chapter && beat && !beatDone(world, chapter.id, world.story.beat) ? walkedTo(beat, chapter) : null
	);
	const brief = $derived.by(() => {
		if (!chapter || !beat) return chapter?.brief ?? '';
		if (beat.kind === 'practice') return beat.brief;
		if (beat.kind === 'scene') return chapter.scenes[beat.index].brief;
		if (beat.kind === 'lesson') return `Your notebook: ${beat.title}`;
		return 'Phrases for the story ahead';
	});
</script>

<div class="tracker">
	<button type="button" class="head" aria-expanded={open} onclick={() => (open = !open)}>
		Your story <span class="count">{doneCount}/{CHAPTERS.length}</span>
	</button>
	{#if open}
		{#if storyFinished(world)}
			<p class="item">You've done every A1 chapter. The neighbors still want to chat: go say hello.</p>
		{:else if chapter}
			<div class="item">
				<p class="title">{chapter.number}. {chapter.title}</p>
				{#if beats.length}
					<div class="steps" aria-label="Step {Math.min(world.story.beat + 1, beats.length)} of {beats.length}">
						{#each beats as _, i (i)}
							<span class:done={i < world.story.beat} class:now={i === world.story.beat}></span>
						{/each}
					</div>
				{/if}
				<p class="brief">{brief}</p>
				{#if walkTo}
					<p class="who">Look for the "!" over {CAST[walkTo.characterId].name}</p>
				{:else}
					<button type="button" class="go" onclick={onGo}
						>{!playing ? 'Start' : beat?.kind === 'practice' ? 'Answer the phone' : 'Carry on'}</button
					>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	.tracker {
		max-width: 16rem;
		color: #f2eadb;
		background: rgba(42, 33, 27, 0.92);
		border: 2px solid #8a5a33;
		border-radius: 4px;
		font-size: 0.8rem;
	}
	.head {
		width: 100%;
		display: flex;
		justify-content: space-between;
		padding: 0.35rem 0.6rem;
		font-weight: 700;
		color: #e6b53c;
		background: none;
		border: none;
	}
	.count {
		opacity: 0.8;
	}
	.item {
		padding: 0.35rem 0.6rem 0.5rem;
		border-top: 1px solid #5e3b20;
	}
	.title {
		font-weight: 700;
	}
	.brief {
		opacity: 0.85;
	}
	.who {
		margin-top: 0.15rem;
		opacity: 0.65;
		font-style: italic;
	}
	.go {
		margin-top: 0.4rem;
		padding: 0.3rem 0.7rem;
		font-weight: 700;
		color: #2a1f1a;
		background: #e6b53c;
		border: none;
		border-radius: 3px;
	}
	.steps {
		display: flex;
		gap: 2px;
		margin: 0.3rem 0;
	}
	.steps span {
		flex: 1;
		height: 4px;
		background: #4a3a2e;
		border-radius: 1px;
	}
	.steps .done {
		background: #9fdc8c;
	}
	.steps .now {
		background: #e6b53c;
	}
</style>
