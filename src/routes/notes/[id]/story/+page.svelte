<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let writing = $state(false);
	let writeError = $state<string | null>(null);

	async function write() {
		writing = true;
		writeError = null;
		trackEvent('tutor_notes_story_requested', { words: data.wordCount, again: !!data.story });
		const res = await fetch(`/api/tutor-notes/${data.note.id}/story`, { method: 'POST' }).catch(() => null);
		const body = await res?.json().catch(() => null);
		if (res?.ok && body?.storyId) {
			await goto(resolve('/generated_story/[id]', { id: body.storyId }));
			return;
		}
		writeError = body?.error ?? 'Writing the story failed. Try again.';
		writing = false;
	}
</script>

<svelte:head><title>Story: {data.note.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes/[id]', { id: data.note.id })}>← {data.note.title}</a>
	<h1>A story from your notes</h1>

	<section class="card" aria-live="polite">
		{#if writing}
			<div class="spinner" aria-hidden="true"></div>
			<p class="stage">Writing a story with the words that fit, then reading it over to check it makes sense…</p>
			<p class="hint">This takes up to a minute. It opens as soon as it's ready.</p>
		{:else}
			<p class="lede">
				A short story in your dialect that uses the words from these notes that fit one scene. Words that don't fit are
				left out, so it reads like a real story. It opens in the story reader: tap any word to see what it means, listen
				to it, and take the quiz at the end.
			</p>
			{#if writeError}<p class="error" role="alert">{writeError}</p>{/if}
			{#if data.story}
				<a class="primary" href={resolve('/generated_story/[id]', { id: data.story.id })}>Read “{data.story.title}”</a>
				<button type="button" class="link" onclick={write}>Write a new story</button>
			{:else}
				<button type="button" class="primary" onclick={write}>Write my story</button>
			{/if}
		{/if}
	</section>
</div>

<style>
	.page {
		max-width: 40rem;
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
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 1.5rem 1.25rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
		text-align: center;
	}
	.lede {
		color: var(--text2);
		line-height: 1.55;
	}
	.hint {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.error {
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
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.spinner {
		width: 2.5rem;
		height: 2.5rem;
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
