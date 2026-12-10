<script lang="ts">
	import { resolve } from '$app/paths';
	import { kindInfo } from '$lib/classroom/kinds';
	import type { AssignmentResult } from '$lib/classroom/metrics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const a = $derived(data.assignment);
	const result = $derived(a.result as AssignmentResult | null);
	const fmt = (ms: number) =>
		new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
	const mins = (s: number | undefined) => (s ? (s < 90 ? `${s} s` : `${Math.round(s / 60)} min`) : null);
</script>

<svelte:head><title>{a.title} | Classroom</title></svelte:head>

<a class="back" href={resolve('/classroom/students/[id]', { id: data.student.id })}>← {data.student.name}</a>

<header class="head">
	<p class="sub"><span aria-hidden="true">{kindInfo(a.kind).icon}</span> {kindInfo(a.kind).label} · assigned {fmt(a.createdAt)}</p>
	<h1>{data.student.name}: {data.session?.title ?? a.title}</h1>
	{#if data.session}
		<a class="link" href={resolve('/classroom/sessions/[id]', { id: data.session.id })}>Open the session</a>
	{/if}
</header>

{#if a.note}<p class="note">Your note: “{a.note}”</p>{/if}

{#if a.status !== 'done' || !result}
	<p class="empty">{a.status === 'in_progress' ? `${data.student.name} has started but not finished.` : `${data.student.name} hasn't started yet.`}</p>
{:else}
	<section class="summary">
		<div class="big">{result.score}<span>/{result.total}</span></div>
		<div class="facts">
			<p>Finished {a.doneAt ? fmt(a.doneAt) : ''}</p>
			{#if mins(result.seconds)}<p>Took {mins(result.seconds)}</p>{/if}
			{#if result.wordsUsed?.length}<p>Used {result.wordsUsed.length} words from class</p>{/if}
		</div>
	</section>

	{#if result.items.length}
		<table class="table">
			<thead>
				<tr><th></th><th>Asked</th><th>Expected</th><th>{data.student.name} answered</th></tr>
			</thead>
			<tbody>
				{#each result.items as item, i (i)}
					<tr class={{ wrong: !item.correct }}>
						<td class="mark">{item.correct ? '✓' : '✗'}</td>
						<td>{item.prompt}</td>
						<td dir="auto">{item.expected}</td>
						<td dir="auto">{item.given || '–'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if result.wordsUsed?.length}
		<p class="used">Words from class they used: <span dir="rtl">{result.wordsUsed.join('، ')}</span></p>
	{/if}
{/if}

{#if data.chat?.lines.length}
	<section class="chat">
		<h2>Chat transcript</h2>
		<ul>
			{#each data.chat.lines as line, i (i)}
				<li class={['line', line.role]}>
					<span class="who">{line.role === 'user' ? data.student.name : 'AI Tutor'}</span>
					{#if line.arabic}<span class="ar" dir="rtl">{line.arabic}</span>{/if}
					{#if line.english}<span class="en">{line.english}</span>{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.head {
		margin: 0.75rem 0 1rem;
	}
	.sub {
		font-size: 0.85rem;
		color: var(--text2);
	}
	h1 {
		margin-top: 0.2rem;
		font-size: 1.5rem;
		font-weight: 700;
	}
	h2 {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.link {
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: underline;
	}
	.note {
		margin-bottom: 1rem;
		font-style: italic;
		color: var(--text2);
	}
	.empty {
		border-radius: 1rem;
		border: 1px dashed var(--tile6);
		padding: 2rem 1rem;
		text-align: center;
		color: var(--text2);
	}
	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1.5rem;
		margin-bottom: 1.25rem;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
	}
	.big {
		font-size: 2.5rem;
		font-weight: 800;
	}
	.big span {
		font-size: 1.25rem;
		color: var(--text2);
	}
	.facts {
		color: var(--text2);
	}
	.table {
		width: 100%;
		border-collapse: collapse;
		border-radius: 1rem;
		overflow: hidden;
		background: var(--tile1);
	}
	.table th,
	.table td {
		border-bottom: 1px solid var(--tile4);
		padding: 0.55rem 0.7rem;
		text-align: left;
		vertical-align: top;
	}
	.table th {
		font-size: 0.8rem;
		color: var(--text2);
	}
	tr.wrong {
		background: color-mix(in srgb, #d9443a 9%, transparent);
	}
	.mark {
		width: 2rem;
		font-weight: 700;
	}
	.used {
		margin-top: 1rem;
		color: var(--text2);
	}
	.chat {
		margin-top: 1.5rem;
	}
	.chat ul {
		margin-top: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.line {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		max-width: 85%;
		border-radius: 1rem;
		background: var(--tile1);
		padding: 0.6rem 0.85rem;
	}
	.line.user {
		align-self: flex-end;
		background: var(--tile3);
	}
	.who {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--text2);
	}
	.ar {
		font-size: 1.15rem;
	}
	.en {
		font-size: 0.85rem;
		color: var(--text2);
	}
	@media (max-width: 640px) {
		.table th:nth-child(3),
		.table td:nth-child(3) {
			display: none;
		}
	}
</style>
