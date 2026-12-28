<script lang="ts">
	import { resolve } from '$app/paths';
	import NoteQuiz from '$lib/components/tutor-notes/NoteQuiz.svelte';
	import type { ResultItem } from '$lib/classroom/metrics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function save(items: ResultItem[]) {
		fetch(`/api/tutor-notes/${data.note.id}/practice`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ kind: 'quiz', items })
		}).catch(() => {});
	}
</script>

<svelte:head><title>Quiz: {data.note.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes/[id]', { id: data.note.id })}>← {data.note.title}</a>
	<h1>5-minute quiz</h1>
	<NoteQuiz words={data.words} dialect={data.note.dialect} onFinish={save} />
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
</style>
