<script lang="ts">
	import { onMount, type ComponentProps } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import LessonPlayerV2 from '$lib/components/LessonPlayerV2.svelte';
	import SentencesPlay from '$lib/components/classroom/play/SentencesPlay.svelte';
	import SpeakingPlay from '$lib/components/classroom/play/SpeakingPlay.svelte';
	import StoryPlay from '$lib/components/classroom/play/StoryPlay.svelte';
	import GamePlay from '$lib/components/classroom/play/GamePlay.svelte';
	import { kindInfo } from '$lib/classroom/kinds';
	import { wordsIn, type AssignmentResult, type ResultItem } from '$lib/classroom/metrics';
	import type { SentenceItem } from '$lib/schemas/lesson-v2-schema';
	import type { Dialect } from '$lib/types/index';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const a = $derived(data.assignment);
	const payload = $derived(a.payload as Record<string, unknown>);
	const words = $derived((payload.words as string[] | undefined) ?? []);
	const dialect = $derived((data.session?.dialect ?? 'egyptian-arabic') as Dialect);
	const result = $derived(a.result as AssignmentResult | null);

	let again = $state(false);
	let playing = $state(false);
	let saving = $state(false);
	let saveError: string | null = $state(null);
	// Bumped on "Do it again" so the exercise starts over.
	let attempt = $state(0);
	const lessonItems: ResultItem[] = [];

	const showResult = $derived(a.status === 'done' && !!result && !again);

	onMount(() => {
		if (a.status === 'assigned') fetch(`/api/classroom/assignments/${a.id}/result`, { method: 'PATCH' }).catch(() => {});
	});

	async function submit(items: ResultItem[]) {
		saving = true;
		saveError = null;
		try {
			const res = await fetch(`/api/classroom/assignments/${a.id}/result`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ items })
			});
			if (!res.ok) throw new Error();
			again = false;
			await invalidateAll();
		} catch {
			saveError = "Your answers didn't save. Check your connection and try again.";
		} finally {
			saving = false;
		}
	}

	function restart() {
		again = true;
		attempt++;
		lessonItems.length = 0;
	}
</script>

<svelte:head><title>{a.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes')}>← My classes</a>
	<header class="head">
		<p class="eyebrow"><span aria-hidden="true">{kindInfo(a.kind).icon}</span> {kindInfo(a.kind).label} from {data.tutorName}</p>
		<h1>{data.session?.title ?? a.title}</h1>
		{#if payload.note}<p class="note">“{payload.note}”</p>{/if}
	</header>

	{#if saving}
		<p class="status" role="status">Saving your answers…</p>
	{:else if saveError}
		<p class="error" role="alert">{saveError}</p>
	{/if}

	{#if showResult && result}
		<section class="card result">
			{#if a.kind === 'chat'}
				<h2>Done: {result.note}</h2>
				{#if result.wordsUsed?.length}
					<p>You used {result.wordsUsed.length} words from class: <span dir="rtl">{result.wordsUsed.join('، ')}</span></p>
				{/if}
			{:else}
				<h2>{result.score} / {result.total}</h2>
				<p>{data.tutorName} can see your answers.</p>
				{#if result.items.some((i) => !i.correct)}
					<h3>To look at again</h3>
					<ul class="misses">
						{#each result.items.filter((i) => !i.correct) as item, i (i)}
							<li>
								<span class="m-prompt">{item.prompt}</span>
								<span class="m-ar" dir="rtl">{item.expected}</span>
							</li>
						{/each}
					</ul>
				{/if}
			{/if}
			<div class="row">
				{#if data.session}<a class="link" href={resolve('/notes/class/[id]', { id: data.session.id })}>Lesson sheet</a>{/if}
				{#if a.kind !== 'chat'}<button type="button" class="btn" onclick={restart}>Do it again</button>{/if}
			</div>
		</section>
	{:else if a.kind === 'lesson'}
		<section class="card center">
			{#if data.lesson}
				<p>{data.lesson.steps.length} steps · about {Math.max(5, Math.round((data.lesson.steps.length * 13) / 60))} minutes</p>
				<button type="button" class="btn" onclick={() => (playing = true)}>Start the lesson</button>
			{:else}
				<p>This lesson isn't ready yet. Ask {data.tutorName} to assign it again.</p>
			{/if}
		</section>
	{:else if a.kind === 'sentences'}
		{#key attempt}
			<SentencesPlay sentences={(payload.sentences as SentenceItem[]) ?? []} {words} {dialect} onDone={submit} />
		{/key}
	{:else if a.kind === 'speaking'}
		{#key attempt}
			<SpeakingPlay sentences={(payload.sentences as SentenceItem[]) ?? []} {words} {dialect} onDone={submit} />
		{/key}
	{:else if a.kind === 'story' && payload.story}
		{#key attempt}
			<StoryPlay story={payload.story as ComponentProps<typeof StoryPlay>['story']} {words} {dialect} onDone={submit} />
		{/key}
	{:else if a.kind === 'game'}
		{#key attempt}
			<GamePlay pairs={(payload.pairs as ComponentProps<typeof GamePlay>['pairs']) ?? []} dialect={data.session?.dialect ?? ''} onDone={submit} />
		{/key}
	{:else if a.kind === 'chat' && data.session}
		{@const goal = Number(payload.goal) || 10}
		{@const sent = data.chatProgress?.messages ?? 0}
		<section class="card">
			<p>
				Chat with the AI Tutor about this class. It only uses the words and grammar from your lesson
				sheet. Send at least {goal} messages.
			</p>
			<p class="progress"><strong>{Math.min(sent, goal)} / {goal}</strong> messages sent</p>
			<div class="row">
				<a class="btn" href="{resolve('/tutor')}?session={data.session.id}&assignment={a.id}">
					{sent ? 'Keep chatting' : 'Start the chat'}
				</a>
				<form method="POST" action="?/finishChat" use:enhance>
					<button type="submit" class="btn btn--quiet" disabled={sent < goal}>I'm done</button>
				</form>
			</div>
			{#if form?.error}<p class="error">{form.error}</p>{/if}
		</section>
	{/if}
</div>

{#if playing && data.lesson}
	<LessonPlayerV2
		lesson={data.lesson}
		user={null}
		onResult={(r) =>
			lessonItems.push({
				prompt: r.prompt,
				expected: r.expected,
				given: r.given,
				correct: r.correct,
				words: wordsIn(r.arabic, words)
			})}
		onClose={() => (playing = false)}
		onLessonComplete={async () => {
			playing = false;
			await submit([...lessonItems]);
		}}
	/>
{/if}

<style>
	.page {
		max-width: 46rem;
		margin: 0 auto;
		padding: 2.5rem 1rem 6rem;
		color: var(--text1);
	}
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.head {
		margin: 0.75rem 0 1.25rem;
	}
	.eyebrow {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}
	h1 {
		margin-top: 0.25rem;
		font-size: clamp(1.4rem, 4vw, 1.8rem);
		font-weight: 700;
	}
	h2 {
		font-size: 1.5rem;
		font-weight: 700;
	}
	h3 {
		margin-top: 1rem;
		font-weight: 700;
	}
	.note {
		margin-top: 0.6rem;
		border-left: 3px solid var(--tile6);
		padding-left: 0.75rem;
		font-style: italic;
		color: var(--text2);
	}
	.card {
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 1.25rem;
	}
	.center {
		text-align: center;
	}
	.card p {
		line-height: 1.6;
	}
	.progress {
		margin-top: 0.75rem;
	}
	.row {
		margin-top: 1rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
	}
	.center .btn {
		margin-top: 0.75rem;
	}
	.btn {
		display: inline-block;
		border-radius: 999px;
		background: #22c55e;
		padding: 0.75rem 1.4rem;
		font-weight: 600;
		color: #fff;
	}
	.btn--quiet {
		border: 2px solid var(--tile6);
		background: transparent;
		color: var(--text1);
	}
	.btn:disabled {
		opacity: 0.5;
	}
	.link {
		font-weight: 600;
		text-decoration: underline;
	}
	.misses {
		margin-top: 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	.misses li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem;
		border-radius: 0.75rem;
		background: var(--tile1);
		padding: 0.55rem 0.8rem;
	}
	.m-prompt {
		color: var(--text2);
	}
	.m-ar {
		font-size: 1.15rem;
		font-weight: 600;
	}
	.status {
		margin-bottom: 1rem;
		color: var(--text2);
	}
	.error {
		margin: 0.75rem 0;
		color: #c0392b;
	}
</style>
