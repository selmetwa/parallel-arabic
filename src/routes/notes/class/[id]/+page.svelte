<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import LessonSheet from '$lib/components/classroom/LessonSheet.svelte';
	import SessionChecklist from '$lib/components/classroom/SessionChecklist.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { kindInfo } from '$lib/classroom/kinds';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const s = $derived(data.session);
	const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
	const subtitle = $derived(`Class of ${fmt(s.date)} with ${data.tutorName} · ${getDialectInfo(s.dialect)?.name ?? s.dialect}`);
</script>

<svelte:head><title>{s.title} | Parallel Arabic</title></svelte:head>

<div class="page">
	<a class="back" href={resolve('/notes')}>← My classes</a>

	{#if !s.selection}
		<header class="head">
			<p class="sub">{subtitle}</p>
			<h1>{s.title}</h1>
		</header>
		{#if s.uploadedByMe}
			<SessionChecklist sessionId={s.id} items={s.items} selection={null} uncovered={s.uncovered} onSaved={invalidateAll} />
		{:else}
			<p class="wait">{data.tutorName} is still going through these notes. The lesson sheet shows up here once they're done.</p>
		{/if}
	{:else}
		<div class="actions">
			<a class="action" href="{resolve('/tutor')}?session={s.id}">
				<span aria-hidden="true">💬</span>
				<span>
					<strong>Chat about this class</strong>
					<span class="muted">With the AI Tutor, using only this class's words and grammar</span>
				</span>
			</a>
			{#each data.assignments as a (a.id)}
				<a class="action" href={resolve('/assignments/[id]', { id: a.id })}>
					<span aria-hidden="true">{kindInfo(a.kind).icon}</span>
					<span>
						<strong>{kindInfo(a.kind).label}</strong>
						<span class="muted">{a.status === 'done' ? `Done · ${a.score ?? ''}` : 'From ' + data.tutorName}</span>
					</span>
				</a>
			{/each}
		</div>
		<LessonSheet items={s.items} selection={s.selection} title={s.title} {subtitle} />
	{/if}
</div>

<style>
	.page {
		max-width: 50rem;
		margin: 0 auto;
		padding: 2.5rem 1rem 5rem;
		color: var(--text1);
	}
	.back {
		display: inline-block;
		margin-bottom: 1rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.head {
		margin-bottom: 1rem;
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
	.wait {
		border-radius: 1rem;
		border: 1px dashed var(--tile6);
		padding: 2rem 1rem;
		text-align: center;
		color: var(--text2);
	}
	.actions {
		display: grid;
		gap: 0.6rem;
		margin-bottom: 1.25rem;
	}
	@media (min-width: 640px) {
		.actions {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	.action {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 0.8rem 1rem;
		font-size: 1.3rem;
	}
	.action:hover {
		border-color: var(--text2);
	}
	.action > span:last-child {
		display: flex;
		flex-direction: column;
		font-size: 0.95rem;
	}
	.muted {
		font-size: 0.8rem;
		color: var(--text2);
	}
</style>
