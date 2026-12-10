<script lang="ts">
	import { ASSIGNMENT_KINDS, type AssignmentKindId } from '$lib/classroom/kinds';

	interface Props {
		sessionId: string;
		studentName: string;
		onAssigned: (id: string) => void;
	}

	let { sessionId, studentName, onAssigned }: Props = $props();

	let kind: AssignmentKindId = $state('lesson');
	let scope: 'all' | 'missed' = $state('all');
	let note = $state('');
	let busy = $state(false);
	let error: string | null = $state(null);

	// A lesson covers the whole session; a chat is open-ended.
	const scoped = $derived(kind !== 'lesson' && kind !== 'chat');
	const slow = $derived(kind === 'lesson' || kind === 'story' || kind === 'sentences' || kind === 'speaking');

	async function assign() {
		busy = true;
		error = null;
		try {
			const res = await fetch('/api/classroom/assignments', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sessionId, kind, scope: scoped ? scope : 'all', note })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = body.error || 'Something went wrong. Try again.';
				return;
			}
			note = '';
			onAssigned(body.id);
		} catch {
			error = 'Lost connection. If it was a lesson, it may still finish: check Results in a minute.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="assign">
	<fieldset class="kinds">
		<legend>What should {studentName} practise?</legend>
		{#each ASSIGNMENT_KINDS as k (k.kind)}
			<label class={['kind', { on: kind === k.kind }]}>
				<input type="radio" name="kind" value={k.kind} bind:group={kind} />
				<span class="icon" aria-hidden="true">{k.icon}</span>
				<span class="label">{k.label}</span>
				<span class="blurb">{k.blurb}</span>
			</label>
		{/each}
	</fieldset>

	{#if scoped}
		<fieldset class="scope">
			<legend>Which words</legend>
			<label><input type="radio" name="scope" value="all" bind:group={scope} /> All words from this session</label>
			<label><input type="radio" name="scope" value="missed" bind:group={scope} /> Only words {studentName} misses often</label>
		</fieldset>
	{/if}

	<label class="note">
		<span>Note to {studentName} <em>(optional)</em></span>
		<textarea bind:value={note} rows="2" maxlength="500" placeholder="e.g. Focus on خلّى with pronouns before Thursday."></textarea>
	</label>

	{#if error}<p class="error" role="alert">{error}</p>{/if}

	<button type="button" class="btn" onclick={assign} disabled={busy}>
		{#if busy}
			{kind === 'lesson' ? 'Building the lesson… (1–2 minutes)' : slow ? 'Writing the practice… (about 20 seconds)' : 'Assigning…'}
		{:else}
			Assign
		{/if}
	</button>
</div>

<style>
	.assign {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	legend {
		margin-bottom: 0.6rem;
		font-weight: 700;
	}
	.kinds {
		display: grid;
		gap: 0.6rem;
	}
	@media (min-width: 640px) {
		.kinds {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1024px) {
		.kinds {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.kind {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 0.6rem;
		row-gap: 0.15rem;
		border-radius: 1rem;
		border: 2px solid var(--tile4);
		background: var(--tile1);
		padding: 0.85rem 0.95rem;
		cursor: pointer;
	}
	.kind.on {
		border-color: var(--text1);
	}
	.kind input {
		position: absolute;
		opacity: 0;
	}
	.kind:focus-within {
		outline: 2px solid var(--text1);
		outline-offset: 2px;
	}
	.icon {
		grid-row: span 2;
		font-size: 1.4rem;
	}
	.label {
		font-weight: 700;
	}
	.blurb {
		font-size: 0.82rem;
		line-height: 1.45;
		color: var(--text2);
	}
	.scope label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.2rem 0;
	}
	.note {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-weight: 600;
	}
	em {
		font-style: normal;
		font-weight: 400;
		color: var(--text2);
	}
	textarea {
		border-radius: 0.75rem;
		border: 2px solid var(--tile6);
		background: var(--tile1);
		padding: 0.55rem 0.75rem;
		font-weight: 400;
		color: var(--text1);
	}
	.error {
		color: #c0392b;
	}
	.btn {
		align-self: flex-start;
		border-radius: 999px;
		background: var(--text1);
		padding: 0.75rem 1.4rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn:disabled {
		opacity: 0.7;
	}
</style>
