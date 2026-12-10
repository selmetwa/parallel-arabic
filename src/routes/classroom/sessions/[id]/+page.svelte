<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import LessonSheet from '$lib/components/classroom/LessonSheet.svelte';
	import SessionChecklist from '$lib/components/classroom/SessionChecklist.svelte';
	import AssignPanel from '$lib/components/classroom/AssignPanel.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { kindInfo } from '$lib/classroom/kinds';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type Tab = 'sheet' | 'assign' | 'results';
	let tab: Tab = $state('sheet');
	let editing = $state(false);

	const s = $derived(data.session);
	const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
	const subtitle = $derived(`Class of ${fmt(s.date)} · ${getDialectInfo(s.dialect)?.name ?? s.dialect}`);

	async function remove() {
		if (!confirm('Delete this session and everything assigned from it?')) return;
		const res = await fetch(`/api/classroom/sessions/${s.id}`, { method: 'DELETE' });
		if (res.ok) await goto(resolve('/classroom/students/[id]', { id: data.student.id }));
	}
</script>

<svelte:head><title>{s.title} | Classroom</title></svelte:head>

<a class="back" href={resolve('/classroom/students/[id]', { id: data.student.id })}>← {data.student.name}</a>

<header class="head">
	<p class="sub">{subtitle}</p>
	<h1>{s.title}</h1>
</header>

{#if !s.selection || editing}
	<SessionChecklist
		sessionId={s.id}
		items={s.items}
		selection={s.selection}
		uncovered={s.uncovered}
		onSaved={async () => {
			editing = false;
			await invalidateAll();
		}}
	/>
{:else}
	<div class="tabs" role="tablist">
		<button type="button" role="tab" aria-selected={tab === 'sheet'} class={['tab', { on: tab === 'sheet' }]} onclick={() => (tab = 'sheet')}>Lesson sheet</button>
		<button type="button" role="tab" aria-selected={tab === 'assign'} class={['tab', { on: tab === 'assign' }]} onclick={() => (tab = 'assign')}>Assign practice</button>
		<button type="button" role="tab" aria-selected={tab === 'results'} class={['tab', { on: tab === 'results' }]} onclick={() => (tab = 'results')}>
			Results ({data.assignments.length})
		</button>
	</div>

	{#if tab === 'sheet'}
		<LessonSheet items={s.items} selection={s.selection} title={s.title} {subtitle} />
		<div class="row-actions">
			<button type="button" class="link" onclick={() => (editing = true)}>Edit what's kept</button>
			<button type="button" class="link danger" onclick={remove}>Delete session</button>
		</div>
		{#if data.student.status === 'pending'}
			<p class="muted">{data.student.name} sees this sheet once they join.</p>
		{/if}
	{:else if tab === 'assign'}
		<AssignPanel
			sessionId={s.id}
			studentName={data.student.name}
			onAssigned={async () => {
				await invalidateAll();
				tab = 'results';
			}}
		/>
	{:else if data.assignments.length === 0}
		<p class="empty">Nothing assigned from this session yet.</p>
	{:else}
		<ul class="cards">
			{#each data.assignments as a (a.id)}
				<li>
					<a class="card" href={resolve('/classroom/assignments/[id]', { id: a.id })}>
						<span class="icon" aria-hidden="true">{kindInfo(a.kind).icon}</span>
						<span class="grow">
							<span class="title">{kindInfo(a.kind).label}</span>
							<span class="meta">Assigned {fmt(a.createdAt)}</span>
						</span>
						<span class={['status', a.status]}>
							{a.status === 'done' ? (a.score ?? 'Done') : a.status === 'in_progress' ? 'Started' : 'Not started'}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	.back {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.head {
		margin: 0.75rem 0 1.25rem;
	}
	.sub {
		font-size: 0.85rem;
		color: var(--text2);
	}
	h1 {
		margin-top: 0.2rem;
		font-size: 1.6rem;
		font-weight: 700;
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
	.row-actions {
		margin-top: 1rem;
		display: flex;
		gap: 1.25rem;
	}
	.link {
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: underline;
		color: var(--text2);
	}
	.link.danger:hover {
		color: #d9443a;
	}
	.muted {
		margin-top: 0.75rem;
		color: var(--text2);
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
		align-items: center;
		gap: 0.9rem;
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 0.85rem 1.1rem;
	}
	.icon {
		font-size: 1.4rem;
	}
	.grow {
		display: flex;
		flex: 1;
		flex-direction: column;
	}
	.title {
		font-weight: 700;
	}
	.meta {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.status {
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.2rem 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	.status.done {
		background: color-mix(in srgb, #22c55e 18%, transparent);
	}
</style>
