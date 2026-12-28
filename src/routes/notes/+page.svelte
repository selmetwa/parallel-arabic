<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll, preloadCode } from '$app/navigation';
	import { resolve } from '$app/paths';
	import SubscribeButton from '$lib/components/SubscribeButton.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { kindInfo } from '$lib/classroom/kinds';
	import { goto } from '$app/navigation';
	import SessionUpload from '$lib/components/classroom/SessionUpload.svelte';
	import type { PageData } from './$types';
	import { groupNoteLessons, noteProgress } from '$lib/helpers/tutor-notes-list';
	import { flushNoteProgress, pendingProgress, withPending, type PendingProgress } from '$lib/helpers/tutor-notes-progress';

	let { data }: { data: PageData } = $props();

	// Which class has its "Add class notes" form open.
	let uploadingFor = $state<string | null>(null);

	const statusLabel: Record<string, string> = {
		extracting: 'Reading…',
		extracted: 'Pick your words',
		building: 'Building…',
		ready: 'Ready',
		failed: "Didn't finish"
	};

	function formatDate(ms: number) {
		return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	// Offline: the service worker keeps each lesson page it serves. Fetch every ready lesson
	// not kept yet (or kept from before it was ready), plus the lesson page's code, so all of
	// them open offline after one visit here online.
	onMount(() => {
		const ready = data.lessons.filter((l) => l.status === 'ready');
		if (!ready.length || !navigator.onLine || !('caches' in window) || !navigator.serviceWorker?.controller) return;
		preloadCode(resolve('/notes/[id]', { id: ready[0].id })).catch(() => {});
		(async () => {
			for (const lesson of ready) {
				const path = `${resolve('/notes/[id]', { id: lesson.id })}/__data.json`;
				const kept = await caches.match(path);
				if (kept && (await kept.text()).includes('"ready"')) continue;
				await fetch(path).catch(() => {});
			}
		})();
	});

	// ~13 s per step, from the lesson player's typical pace.
	const minutes = (steps: number | null) => (steps ? Math.max(5, Math.round((steps * 13) / 60)) : null);

	// Steps taken offline sit on the device until sent; show them meanwhile, and once they're
	// sent, reload so the list shows what the server has.
	let pending = $state<Record<string, PendingProgress>>({});
	$effect(() => {
		const userId = data.user?.id;
		if (!userId) return;
		const flush = async () => {
			if (await flushNoteProgress(userId)) await invalidateAll();
			pending = pendingProgress(userId);
		};
		pending = pendingProgress(userId);
		flush();
		window.addEventListener('online', flush);
		return () => window.removeEventListener('online', flush);
	});

	const entries = $derived(groupNoteLessons(data.lessons.map((l) => withPending(l, pending[l.id]))));
	type Lesson = (typeof data.lessons)[number];
</script>

{#snippet lessonRow(lesson: Lesson, part: number | null)}
	{@const info = getDialectInfo(lesson.dialect)}
	{@const progress = noteProgress(lesson)}
	<a class="row" href={resolve('/notes/[id]', { id: lesson.id })}>
		<div class="row-main">
			<p class="row-title">{part ? `Part ${part}` : lesson.title}</p>
			<p class="row-meta">
				{#if !part}{info?.shortName ?? lesson.dialect} · {formatDate(lesson.created_at)}{#if lesson.mode === 'quick'} · Quick refresh{/if}{/if}
				{#if lesson.status === 'ready' && lesson.word_count}
					{part ? '' : '·'} {lesson.word_count} words · ~{minutes(lesson.step_count)} min
				{/if}
			</p>
			{#if progress?.kind === 'in_progress'}
				<div class="bar" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.step}>
					<span style="width: {(progress.step / progress.total) * 100}%"></span>
				</div>
			{/if}
		</div>
		{#if progress?.kind === 'in_progress'}
			<span class="status status-progress">In progress · step {progress.step} of {progress.total}</span>
		{:else if progress?.kind === 'done'}
			<span class="status status-done">✓ Done</span>
		{:else}
			<span class="status status-{lesson.status}">{lesson.status === 'extracted' && lesson.selection ? 'Builds when opened' : (statusLabel[lesson.status] ?? lesson.status)}</span>
		{/if}
	</a>
{/snippet}

<div class="page">
	<header class="head">
		<p class="eyebrow">Tutor notes</p>
		<h1>Practise what you covered with your tutor</h1>
		<p class="lede">
			Paste the notes from a lesson, or upload the doc. We pull out every word and grammar point, you pick what to
			keep, and get a practice lesson built from them. Every word also joins your review deck.
		</p>
		{#if data.isSubscribed}
			<div class="head-actions">
				<a class="primary" href={resolve('/notes/new')}>New from notes</a>
				{#if data.lessons.length}
					<a class="all-words" href={resolve('/notes/words')}>All your class words →</a>
				{/if}
			</div>
		{/if}
	</header>

	{#each data.classes as c (c.id)}
		{@const open = c.assignments.filter((x) => x.status !== 'done')}
		<section class="class">
			<div class="class-head">
				<h2>Class with {c.tutorName}</h2>
				<span class="class-dialect">{getDialectInfo(c.dialect)?.shortName ?? c.dialect}</span>
				<button type="button" class="class-add" onclick={() => (uploadingFor = uploadingFor === c.id ? null : c.id)}>
					{uploadingFor === c.id ? 'Close' : '+ Add class notes'}
				</button>
			</div>
			{#if uploadingFor === c.id}
				<div class="card class-upload">
					<SessionUpload classroomStudentId={c.id} onUploaded={(id) => goto(resolve('/notes/class/[id]', { id }))} />
				</div>
			{/if}
			{#if open.length}
				<h3 class="class-sub">To do ({open.length})</h3>
				<ul class="list">
					{#each open as x (x.id)}
						<li>
							<a class="row" href={resolve('/assignments/[id]', { id: x.id })}>
								<div class="row-main">
									<p class="row-title"><span aria-hidden="true">{kindInfo(x.kind).icon}</span> {x.title}</p>
								</div>
								<span class="status status-extracted">{x.status === 'in_progress' ? 'Started' : 'New'}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
			<h3 class="class-sub">Lesson sheets</h3>
			{#if c.sessions.length === 0}
				<p class="class-empty">{c.tutorName} hasn't uploaded any class notes yet.</p>
			{:else}
				<ul class="list">
					{#each c.sessions as s (s.id)}
						<li>
							<a class="row" href={resolve('/notes/class/[id]', { id: s.id })}>
								<div class="row-main">
									<p class="row-title">{s.title}</p>
									<p class="row-meta">Class of {formatDate(s.date)}</p>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
			{#if c.assignments.some((x) => x.status === 'done')}
				<details class="done">
					<summary>Finished work ({c.assignments.filter((x) => x.status === 'done').length})</summary>
					<ul class="list">
						{#each c.assignments.filter((x) => x.status === 'done') as x (x.id)}
							<li>
								<a class="row" href={resolve('/assignments/[id]', { id: x.id })}>
									<div class="row-main"><p class="row-title">{x.title}</p></div>
									<span class="status status-ready">{x.score ?? 'Done'}</span>
								</a>
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		</section>
	{/each}

	{#if data.classes.length && !data.isSubscribed}
		<!-- Class work is free; solo Tutor Notes needs a subscription. -->
	{:else if !data.isSubscribed}
		<section class="card paywall">
			<p class="paywall-ar" dir="rtl">مِن دَرسَك</p>
			<h2>Tutor notes come with a subscription</h2>
			<p>Turn messy lesson docs into a lesson with recognition, writing, sentence building, speaking and a roleplay.</p>
			<SubscribeButton />
		</section>
	{:else if data.lessons.length === 0}
		<section class="card empty">
			<h2>No notes yet</h2>
			<p>After your next session, paste your tutor's notes here. Tables, loose sentences and grammar notes all work.</p>
		</section>
	{:else}
		<ul class="list list-grid">
			{#each entries as entry (entry.kind === 'single' ? entry.lesson.id : entry.id)}
				<li>
					{#if entry.kind === 'single'}
						{@render lessonRow(entry.lesson, null)}
					{:else}
						{@const first = entry.lessons[0]}
						{@const states = entry.lessons.map(noteProgress)}
						{@const doneCount = states.filter((x) => x?.kind === 'done').length}
						{@const startedCount = states.filter((x) => x?.kind === 'in_progress').length}
						<section class="group" aria-label={entry.title}>
							<div class="group-head">
								<p class="row-title">{entry.title}</p>
								<p class="row-meta">
									{getDialectInfo(first.dialect)?.shortName ?? first.dialect} · {formatDate(first.created_at)} ·
									{entry.lessons.length} lessons from one set of notes{#if startedCount}&nbsp;· {startedCount} in progress{/if}{#if doneCount}&nbsp;· {doneCount} done{/if}
								</p>
							</div>
							<ol class="list group-parts">
								{#each entry.lessons as lesson, i (lesson.id)}
									<li>{@render lessonRow(lesson, i + 1)}</li>
								{/each}
							</ol>
						</section>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.head-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
	}
	.all-words {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.page {
		padding: 2.5rem clamp(1rem, 3vw, 2.5rem) 4rem;
		color: var(--text1);
	}

	.class {
		margin-bottom: 2rem;
	}
	.class-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 0.5rem;
	}
	.class-head h2 {
		font-size: 1.2rem;
		font-weight: 700;
	}
	.class-dialect {
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.1rem 0.55rem;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.class-add {
		margin-left: auto;
		font-size: 0.85rem;
		font-weight: 600;
		text-decoration: underline;
		color: var(--text2);
	}
	.class-upload {
		margin: 0.75rem 0;
		text-align: left;
	}
	.class-sub {
		margin: 1rem 0 0.5rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--text2);
	}
	.class-empty {
		color: var(--text2);
	}
	.done {
		margin-top: 1rem;
	}
	.done summary {
		cursor: pointer;
		margin-bottom: 0.5rem;
		font-weight: 600;
		color: var(--text2);
	}

	.head {
		margin-bottom: 2rem;
	}
	.eyebrow {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text2);
	}
	h1 {
		margin-top: 0.35rem;
		font-size: clamp(1.6rem, 4vw, 2.1rem);
		font-weight: 700;
		line-height: 1.2;
	}
	.lede {
		margin-top: 0.75rem;
		max-width: 38rem;
		color: var(--text2);
		line-height: 1.55;
	}

	.primary {
		display: inline-block;
		margin-top: 1.25rem;
		padding: 0.8rem 1.3rem;
		border-radius: 0.9rem;
		font-weight: 600;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
		transition: transform 0.14s ease, box-shadow 0.14s ease;
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: 0 0 0 #15803d;
	}

	.card {
		padding: 2rem 1.5rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		text-align: center;
	}
	.card h2 {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.card p {
		margin: 0.5rem auto 0;
		max-width: 30rem;
		color: var(--text2);
		line-height: 1.5;
	}
	.paywall-ar {
		font-size: 2.5rem;
		font-weight: 700;
		margin-bottom: 0.5rem !important;
		color: var(--text1) !important;
	}
	.paywall :global(button),
	.paywall :global(a) {
		margin-top: 1.25rem;
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	/* Wide screens: lessons sit side by side instead of stretching across. */
	.list-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 26rem), 1fr));
		align-items: start;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1rem 1.1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
		transition: transform 0.15s ease, border-color 0.15s ease;
	}
	.row:hover {
		transform: translateY(-2px);
		border-color: var(--tile6);
	}
	.row-main {
		flex: 1;
		min-width: 0;
	}
	.row-title {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row-meta {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.status {
		flex-shrink: 0;
		padding: 0.25rem 0.7rem;
		border-radius: 100px;
		font-size: 0.75rem;
		font-weight: 600;
		border: 2px solid var(--tile5);
		color: var(--text2);
	}
	.status-ready {
		border-color: #2e9e5b;
		color: #2e9e5b;
	}
	.status-extracted {
		border-color: var(--text2);
		color: var(--text1);
	}
	.status-progress {
		border-color: #0ea5e9;
		color: #0369a1;
	}
	.status-done {
		border-color: #2e9e5b;
		background: rgba(46, 158, 91, 0.12);
		color: #2e9e5b;
	}
	.bar {
		margin-top: 0.5rem;
		height: 0.3rem;
		max-width: 16rem;
		overflow: hidden;
		border-radius: 999px;
		background: var(--tile5);
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: #0ea5e9;
	}
	.group {
		padding: 1rem;
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
	}
	.group-head {
		padding: 0 0.2rem 0.75rem;
	}
	.group-parts .row {
		padding: 0.75rem 1rem;
	}
	.status-failed {
		border-color: #d65745;
		color: #d65745;
	}
</style>
