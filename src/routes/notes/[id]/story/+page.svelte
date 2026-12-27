<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import StoryPlay from '$lib/components/classroom/play/StoryPlay.svelte';
	import { wordsIn, type ResultItem } from '$lib/classroom/metrics';
	import type { NoteStory } from '$lib/helpers/tutor-notes-practice';
	import type { Dialect } from '$lib/types/index';
	import { trackEvent } from '$lib/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let story = $state<NoteStory | null>(untrack(() => data.story));
	let writing = $state(false);
	let writeError = $state<string | null>(null);
	let result = $state<{ score: number; total: number } | null>(null);
	// Bumped for a new story, so the reader starts over.
	let round = $state(0);

	const used = $derived(story ? wordsIn(story.sentences.map((s) => s.arabic).join(' '), data.words) : []);

	async function write() {
		writing = true;
		writeError = null;
		trackEvent('tutor_notes_story_requested', { words: data.words.length, again: !!story });
		const res = await fetch(`/api/tutor-notes/${data.note.id}/story`, { method: 'POST' }).catch(() => null);
		const body = await res?.json().catch(() => null);
		if (res?.ok && body?.story) {
			story = body.story;
			result = null;
			round++;
		} else {
			writeError = body?.error ?? 'Writing the story failed. Try again.';
		}
		writing = false;
	}

	function done(items: ResultItem[]) {
		result = { score: items.filter((i) => i.correct).length, total: items.length };
		trackEvent('tutor_notes_story_finished', result);
		fetch(`/api/tutor-notes/${data.note.id}/practice`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ kind: 'story', items })
		}).catch(() => {});
	}
</script>

<svelte:head><title>Story: {data.note.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes/[id]', { id: data.note.id })}>← {data.note.title}</a>
	<h1>A story from your notes</h1>

	{#if writing}
		<section class="card center" aria-live="polite">
			<div class="spinner" aria-hidden="true"></div>
			<p class="stage">Writing a story with the words that fit, then reading it over to check it makes sense…</p>
			<p class="hint">This takes up to a minute.</p>
		</section>
	{:else if !story}
		<section class="card center">
			<p class="lede">
				A short story in your dialect that uses the words from these notes that fit one scene. Words that don't fit are left
				out, so it reads like a real story. Tap any word to see what it means, then answer 4 questions.
			</p>
			{#if writeError}<p class="error" role="alert">{writeError}</p>{/if}
			<button type="button" class="primary" onclick={write}>Write my story</button>
		</section>
	{:else}
		{#if used.length}
			<p class="used">
				Uses {used.length} of your words: <span lang="ar" dir="rtl">{used.join('، ')}</span>
			</p>
		{/if}
		{#key round}
			<StoryPlay {story} words={data.words} dialect={data.note.dialect as Dialect} onDone={done} />
		{/key}
		{#if result}
			<p class="score" role="status">{result.score} of {result.total} right.</p>
		{/if}
		{#if writeError}<p class="error" role="alert">{writeError}</p>{/if}
		<button type="button" class="link" onclick={write}>Write a new story</button>
	{/if}
</div>

<style>
	.page {
		max-width: 44rem;
		margin: 0 auto;
		padding: 2.5rem 1rem 6rem;
		color: var(--text1);
	}
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	h1 {
		margin: 0.5rem 0 1rem;
		font-size: 1.6rem;
		font-weight: 800;
	}
	.card {
		padding: 1.5rem 1.25rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
	}
	.center {
		text-align: center;
	}
	.lede {
		color: var(--text2);
		line-height: 1.55;
		margin-bottom: 1.1rem;
	}
	.used {
		margin-bottom: 0.75rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.score {
		margin-top: 1rem;
		font-weight: 700;
	}
	.stage {
		margin-top: 1rem;
	}
	.hint {
		margin-top: 0.4rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.error {
		margin: 0.75rem 0;
		color: #d65745;
	}
	.primary {
		padding: 0.85rem 1.4rem;
		border-radius: 1rem;
		font-weight: 700;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
	}
	.link {
		display: inline-block;
		margin-top: 1.25rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.spinner {
		width: 2.5rem;
		height: 2.5rem;
		margin: 0 auto;
		border-radius: 50%;
		border: 3px solid var(--tile5);
		border-top-color: #22c55e;
		animation: spin 0.9s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spinner {
			animation: none;
		}
	}
</style>
