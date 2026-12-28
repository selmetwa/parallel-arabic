<script lang="ts">
	import { resolve } from '$app/paths';
	import NoteQuiz from '$lib/components/tutor-notes/NoteQuiz.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Quiz: all your class words | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes/words')}>← All your class words</a>
	<h1>5-minute quiz</h1>
	<p class="sub">10 words picked from all your notes.</p>
	<NoteQuiz words={data.words} dialect={data.dialect} />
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
		margin: 0.5rem 0 0.25rem;
		font-size: 1.6rem;
		font-weight: 800;
	}
	.sub {
		margin-bottom: 1rem;
		color: var(--text2);
	}
</style>
