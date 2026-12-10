<script lang="ts">
	import { NOTES_ACCEPT, notesFileError } from '$lib/classroom/upload';

	interface Props {
		classroomStudentId: string;
		/** Called with the new session's id once its notes are read. */
		onUploaded: (id: string) => void;
	}

	let { classroomStudentId, onUploaded }: Props = $props();

	let mode: 'paste' | 'upload' = $state('paste');
	let text = $state('');
	let file: File | null = $state(null);
	let date = $state(new Date().toISOString().slice(0, 10));
	let error: string | null = $state(null);
	let submitting = $state(false);
	let dragging = $state(false);

	const ready = $derived(mode === 'paste' ? text.trim().length > 0 : file !== null);

	function pick(f: File | undefined | null) {
		error = null;
		if (!f) return;
		error = notesFileError(f);
		if (!error) file = f;
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!ready || submitting) return;
		submitting = true;
		error = null;
		// Midday local time, so the date doesn't shift across time zones.
		const sessionDate = new Date(`${date}T12:00:00`).getTime();
		try {
			let res: Response;
			if (mode === 'upload' && file) {
				const form = new FormData();
				form.append('file', file);
				form.append('classroomStudentId', classroomStudentId);
				form.append('sessionDate', String(sessionDate));
				res = await fetch('/api/classroom/sessions', { method: 'POST', body: form });
			} else {
				res = await fetch('/api/classroom/sessions', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ text, classroomStudentId, sessionDate })
				});
			}
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				error = body.error || 'Something went wrong. Try again.';
				return;
			}
			onUploaded(body.id);
		} catch {
			error = 'Lost connection. Try again.';
		} finally {
			submitting = false;
		}
	}
</script>

<form class="upload" onsubmit={submit}>
	<div class="top">
		<div class="seg" role="group" aria-label="How to add notes">
			<button type="button" class={['seg-btn', { on: mode === 'paste' }]} onclick={() => (mode = 'paste')}>Paste</button>
			<button type="button" class={['seg-btn', { on: mode === 'upload' }]} onclick={() => (mode = 'upload')}>Upload a file</button>
		</div>
		<label class="date">
			<span>Class date</span>
			<input type="date" bind:value={date} required />
		</label>
	</div>

	{#if mode === 'paste'}
		<label class="sr-only" for="notes-{classroomStudentId}">Class notes</label>
		<textarea
			id="notes-{classroomStudentId}"
			bind:value={text}
			rows="10"
			dir="auto"
			placeholder="Paste the doc from class: word lists, tables, example sentences, grammar notes. Messy is fine."
		></textarea>
	{:else}
		<label
			class={['drop', { dragging }]}
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={(e) => {
				e.preventDefault();
				dragging = false;
				pick(e.dataTransfer?.files[0]);
			}}
		>
			<input type="file" accept={NOTES_ACCEPT} class="sr-only" onchange={(e) => pick(e.currentTarget.files?.[0])} />
			{#if file}
				<span class="drop-title">{file.name}</span>
				<span class="drop-hint">Tap to choose a different file</span>
			{:else}
				<span class="drop-title">Drop a .docx, .pdf or photo here</span>
				<span class="drop-hint">or tap to choose · up to 4 MB · Google Docs: File → Download → .docx</span>
			{/if}
		</label>
	{/if}

	{#if error}<p class="error" role="alert">{error}</p>{/if}

	<button type="submit" class="btn" disabled={!ready || submitting}>
		{submitting ? 'Reading the notes… (about 30 seconds)' : 'Read the notes'}
	</button>
</form>

<style>
	.upload {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.seg {
		display: inline-flex;
		border-radius: 999px;
		border: 2px solid var(--tile5);
		padding: 0.2rem;
	}
	.seg-btn {
		border-radius: 999px;
		padding: 0.35rem 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
	}
	.seg-btn.on {
		background: var(--text1);
		color: var(--tile1);
	}
	.date {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
	}
	input[type='date'],
	textarea {
		border-radius: 0.75rem;
		border: 2px solid var(--tile6);
		background: var(--tile1);
		padding: 0.55rem 0.75rem;
		color: var(--text1);
	}
	textarea {
		width: 100%;
		font-size: 1rem;
		line-height: 1.6;
	}
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		border-radius: 1rem;
		border: 2px dashed var(--tile6);
		padding: 2rem 1rem;
		text-align: center;
		cursor: pointer;
	}
	.drop.dragging {
		border-color: var(--text1);
		background: var(--tile3);
	}
	.drop-title {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.drop-hint {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.error {
		color: #c0392b;
	}
	.btn {
		align-self: flex-start;
		border-radius: 999px;
		background: var(--text1);
		padding: 0.75rem 1.3rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn:disabled {
		opacity: 0.6;
	}
</style>
