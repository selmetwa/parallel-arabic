<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DialectTag from '$lib/components/classroom/DialectTag.svelte';
	import SessionUpload from '$lib/components/classroom/SessionUpload.svelte';
	import { kindInfo } from '$lib/classroom/kinds';
	import { missedOften } from '$lib/classroom/metrics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type Tab = 'sessions' | 'words' | 'grammar' | 'assignments';
	let tab: Tab = $state('sessions');
	let uploading = $state(false);
	let copied = $state(false);

	const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
	const missed = $derived(data.words.filter(missedOften).length);

	async function copyInvite(token: string) {
		await navigator.clipboard.writeText(`${page.url.origin}/classroom/join/${token}`).catch(() => {});
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	const tabs: { id: Tab; label: string }[] = $derived([
		{ id: 'sessions', label: `Sessions (${data.sessions.length})` },
		{ id: 'words', label: `Words (${data.words.length})` },
		{ id: 'grammar', label: `Grammar (${data.grammar.length})` },
		{ id: 'assignments', label: `Assignments (${data.assignments.length})` }
	]);
</script>

<svelte:head><title>{data.student.name} | Classroom</title></svelte:head>

<a class="back" href={resolve('/classroom')}>← Your class</a>

<header class="head">
	<div class="who">
		<h1>{data.student.name}</h1>
		<DialectTag dialect={data.student.dialect} />
		{#if data.student.status === 'pending'}<span class="pill">Invited</span>{/if}
	</div>
	<button type="button" class="btn" onclick={() => (uploading = !uploading)} aria-expanded={uploading}>
		{uploading ? 'Close' : '+ Upload class notes'}
	</button>
</header>

{#if data.student.inviteToken}
	{@const token = data.student.inviteToken}
	<p class="invite">
		{data.student.name} hasn't joined yet. Everything you upload and assign is waiting for them.
		<button type="button" class="link" onclick={() => copyInvite(token)}>{copied ? 'Copied' : 'Copy invite link'}</button>
	</p>
{/if}

{#if uploading}
	<section class="panel">
		<h2>Notes from a class</h2>
		<p class="muted">One upload per class. We'll pull out the words, grammar points and sentences.</p>
		<div class="upload">
			<SessionUpload
				classroomStudentId={data.student.id}
				onUploaded={(id) => goto(resolve('/classroom/sessions/[id]', { id }))}
			/>
		</div>
	</section>
{/if}

<div class="tabs" role="tablist">
	{#each tabs as t (t.id)}
		<button type="button" role="tab" aria-selected={tab === t.id} class={['tab', { on: tab === t.id }]} onclick={() => (tab = t.id)}>
			{t.label}
		</button>
	{/each}
</div>

{#if tab === 'sessions'}
	{#if data.sessions.length === 0}
		<p class="empty">No sessions yet. Upload the notes from your last class to get started.</p>
	{:else}
		<ul class="cards">
			{#each data.sessions as s (s.id)}
				<li>
					<a class="card" href={resolve('/classroom/sessions/[id]', { id: s.id })}>
						<span class="date">{fmt(s.date)}</span>
						<span class="title">{s.title}</span>
						<span class="meta">
							{s.wordCount} words
							{#if !s.saved}· <strong>needs review</strong>{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{:else if tab === 'words'}
	{#if data.words.length === 0}
		<p class="empty">Words from every session show up here, with how often {data.student.name} gets each one right.</p>
	{:else}
		{#if missed}<p class="muted">{missed} {missed === 1 ? 'word' : 'words'} missed often, at the top.</p>{/if}
		<table class="table">
			<thead>
				<tr><th>Word</th><th>Meaning</th><th class="num">✓</th><th class="num">✗</th></tr>
			</thead>
			<tbody>
				{#each data.words as w, i (i)}
					<tr class={{ hot: missedOften(w) }}>
						<td><span class="ar" lang="ar" dir="rtl">{w.arabic}</span> <span class="tr">{w.transliteration}</span></td>
						<td>{w.english}</td>
						<td class="num">{w.right}</td>
						<td class="num">{w.wrong}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
{:else if tab === 'grammar'}
	{#if data.grammar.length === 0}
		<p class="empty">Grammar points from your sessions show up here.</p>
	{:else}
		{#each data.grammar as g, i (i)}
			<section class="grammar">
				<h3>{g.title}</h3>
				<p class="muted small">From <a href={resolve('/classroom/sessions/[id]', { id: g.sessionId })}>{g.sessionTitle}</a></p>
				{#if g.explanation}<p class="text">{g.explanation}</p>{/if}
				<ul>
					{#each g.examples as e, j (j)}
						<li><span class="ar" lang="ar" dir="rtl">{e.arabic}</span> <span class="muted">{e.english}</span></li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
{:else if data.assignments.length === 0}
	<p class="empty">Open a session and assign practice from it. Results show up here.</p>
{:else}
	<ul class="cards">
		{#each data.assignments as a (a.id)}
			<li>
				<a class="card row" href={resolve('/classroom/assignments/[id]', { id: a.id })}>
					<span class="icon" aria-hidden="true">{kindInfo(a.kind).icon}</span>
					<span class="grow">
						<span class="title">{a.title}</span>
						<span class="meta">{kindInfo(a.kind).label} · assigned {fmt(a.createdAt)}</span>
					</span>
					<span class={['status', a.status]}>
						{a.status === 'done' ? (a.score ?? 'Done') : a.status === 'in_progress' ? 'Started' : 'Not started'}
					</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.head {
		margin: 0.75rem 0 1rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.who {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	h1 {
		font-size: 1.75rem;
		font-weight: 700;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 700;
	}
	h3 {
		font-weight: 700;
	}
	.pill {
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.1rem 0.55rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
	.btn {
		border-radius: 999px;
		background: var(--text1);
		padding: 0.65rem 1.2rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.invite {
		margin-bottom: 1rem;
		border-radius: 0.9rem;
		background: var(--tile3);
		padding: 0.75rem 1rem;
		color: var(--text2);
	}
	.link {
		font-weight: 600;
		text-decoration: underline;
		color: var(--text1);
	}
	.panel {
		margin-bottom: 1.25rem;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
	}
	.upload {
		margin-top: 1rem;
	}
	.muted {
		color: var(--text2);
	}
	.small {
		font-size: 0.85rem;
	}
	.small a {
		text-decoration: underline;
	}
	.tabs {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		margin-bottom: 1rem;
		border-bottom: 1px solid var(--tile4);
	}
	.tab {
		flex-shrink: 0;
		border-bottom: 3px solid transparent;
		padding: 0.6rem 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}
	.tab.on {
		border-color: var(--text1);
		color: var(--text1);
	}
	.empty {
		border-radius: 1rem;
		border: 1px dashed var(--tile6);
		padding: 2rem 1rem;
		text-align: center;
		color: var(--text2);
	}
	.cards {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 0.9rem 1.1rem;
	}
	.card:hover {
		border-color: var(--text2);
	}
	.card.row {
		flex-direction: row;
		align-items: center;
		gap: 0.9rem;
	}
	.grow {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}
	.icon {
		font-size: 1.4rem;
	}
	.date {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.title {
		font-weight: 700;
	}
	.meta {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.status {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.2rem 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	.status.done {
		background: color-mix(in srgb, #22c55e 18%, transparent);
	}
	.table {
		width: 100%;
		border-collapse: collapse;
		overflow: hidden;
		border-radius: 1rem;
		background: var(--tile1);
	}
	.table th,
	.table td {
		border-bottom: 1px solid var(--tile4);
		padding: 0.55rem 0.75rem;
		text-align: left;
	}
	.table th {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.num {
		width: 3rem;
		text-align: center !important;
		font-variant-numeric: tabular-nums;
	}
	tr.hot {
		background: color-mix(in srgb, #d9443a 10%, transparent);
	}
	.ar {
		font-size: 1.2rem;
		font-weight: 600;
	}
	.tr {
		font-size: 0.85rem;
		font-style: italic;
		color: var(--text2);
	}
	.grammar {
		margin-bottom: 0.75rem;
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1rem 1.1rem;
	}
	.grammar .text {
		margin-top: 0.4rem;
		line-height: 1.55;
	}
	.grammar ul {
		margin-top: 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
</style>
