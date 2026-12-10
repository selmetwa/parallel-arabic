<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
	import { isSentence } from '$lib/classroom/sheet';

	interface Props {
		sessionId: string;
		items: ExtractedItem[];
		/** The saved selection, to edit it again; null ticks everything. */
		selection: number[] | null;
		uncovered: string[];
		onSaved: () => void;
	}

	let { sessionId, items, selection, uncovered, onSaved }: Props = $props();

	const deselected = new SvelteSet<number>(
		untrack(() => (selection ? items.map((_, i) => i).filter((i) => !selection.includes(i)) : []))
	);
	let saving = $state(false);
	let error: string | null = $state(null);

	const sections = $derived.by(() => {
		// Topics in order of first appearance.
		const words: { title: string; idx: number[] }[] = [];
		const sentences: number[] = [];
		const grammar: number[] = [];
		items.forEach((item, i) => {
			if (item.kind === 'concept') grammar.push(i);
			else if (isSentence(item)) sentences.push(i);
			else {
				const topic = words.find((w) => w.title === (item.group || 'Words'));
				if (topic) topic.idx.push(i);
				else words.push({ title: item.group || 'Words', idx: [i] });
			}
		});
		return [
			...words,
			...(grammar.length ? [{ title: 'Grammar points', idx: grammar }] : []),
			...(sentences.length ? [{ title: 'Sentences from class', idx: sentences }] : [])
		];
	});
	const all = $derived(items.map((_, i) => i));
	const keptCount = $derived(all.length - deselected.size);

	function toggle(i: number) {
		if (deselected.has(i)) deselected.delete(i);
		else deselected.add(i);
	}
	function setAll(idx: number[], on: boolean) {
		for (const i of idx) {
			if (on) deselected.delete(i);
			else deselected.add(i);
		}
	}

	async function save() {
		saving = true;
		error = null;
		try {
			const res = await fetch(`/api/classroom/sessions/${sessionId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ selection: all.filter((i) => !deselected.has(i)) })
			});
			if (!res.ok) {
				error = (await res.json().catch(() => ({}))).error || 'Saving failed. Try again.';
				return;
			}
			onSaved();
		} catch {
			error = 'Lost connection. Try again.';
		} finally {
			saving = false;
		}
	}
</script>

<div class="checklist">
	<p class="lede">
		Here's what we found in the notes. Untick anything that shouldn't be on the lesson sheet or in
		practice.
	</p>
	<div class="bulk">
		<button type="button" class="link" onclick={() => setAll(all, true)}>Select all</button>
		<button type="button" class="link" onclick={() => setAll(all, false)}>Select none</button>
	</div>

	{#each sections as section (section.title)}
		{@const allOn = section.idx.every((i) => !deselected.has(i))}
		<section class="group">
			<div class="group-head">
				<h3>{section.title}</h3>
				<button type="button" class="link" onclick={() => setAll(section.idx, !allOn)}>{allOn ? 'Untick all' : 'Tick all'}</button>
			</div>
			<ul class="list">
				{#each section.idx as i (i)}
					{@const item = items[i]}
					<li>
						<label class={['row', { off: deselected.has(i) }]}>
							<input type="checkbox" checked={!deselected.has(i)} onchange={() => toggle(i)} />
							<span class="entry">
								<span class="ar" lang="ar" dir="rtl">{item.arabicTashkeel || item.arabic}</span>
								<span class="tr">{item.transliteration}</span>
								<span class="en">{item.english}</span>
								{#if item.explanation}<span class="note">{item.explanation}</span>{/if}
							</span>
						</label>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	{#if uncovered.length}
		<p class="uncovered">Not picked up: <span dir="rtl">{uncovered.join('، ')}</span></p>
	{/if}

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<div class="footer">
		<span>{keptCount} of {all.length} kept</span>
		<button type="button" class="btn" disabled={saving || keptCount === 0} onclick={save}>
			{saving ? 'Saving…' : 'Save lesson sheet'}
		</button>
	</div>
</div>

<style>
	.lede {
		line-height: 1.55;
		color: var(--text2);
	}
	.bulk {
		margin-top: 0.6rem;
		display: flex;
		gap: 1rem;
	}
	.link {
		font-size: 0.85rem;
		font-weight: 600;
		text-decoration: underline;
		color: var(--text2);
	}
	.group {
		margin-top: 1.25rem;
	}
	.group-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		margin-bottom: 0.4rem;
	}
	h3 {
		font-weight: 700;
	}
	.list {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--tile4);
		border-radius: 0.9rem;
		overflow: hidden;
		background: var(--tile1);
	}
	.list li + li {
		border-top: 1px solid var(--tile4);
	}
	.row {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.65rem 0.9rem;
		cursor: pointer;
	}
	.row.off {
		opacity: 0.5;
	}
	.row input {
		margin-top: 0.45rem;
		width: 1.1rem;
		height: 1.1rem;
		flex-shrink: 0;
		accent-color: #22c55e;
	}
	.entry {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.7rem;
		min-width: 0;
	}
	.ar {
		font-size: 1.25rem;
		font-weight: 600;
		line-height: 1.6;
	}
	.tr {
		font-style: italic;
		color: var(--text2);
	}
	.note {
		flex-basis: 100%;
		font-size: 0.8rem;
		color: var(--text2);
	}
	.uncovered {
		margin-top: 1rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.error {
		margin-top: 1rem;
		color: #c0392b;
	}
	.footer {
		position: sticky;
		bottom: 0;
		margin-top: 1.25rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		border-top: 1px solid var(--tile4);
		background: var(--tile2);
		padding: 0.8rem 0;
		font-weight: 600;
	}
	.btn {
		border-radius: 999px;
		background: #22c55e;
		padding: 0.7rem 1.3rem;
		font-weight: 600;
		color: #fff;
	}
	.btn:disabled {
		opacity: 0.6;
	}
</style>
