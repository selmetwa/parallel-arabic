<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import { SvelteSet } from 'svelte/reactivity';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import SubscribeButton from '$lib/components/SubscribeButton.svelte';
	import { getDialectInfo, SELECTABLE_DIALECTS } from '$lib/constants/dialects';
	import { DIARY_MAX_CHARS, sentenceChanged, type DiaryEntry, type DiaryWord } from '$lib/constants/diary';
	import type { Dialect } from '$lib/types/index';
	import DiaryEditor from '$lib/components/diary/DiaryEditor.svelte';
	import ArabicKeys from '$lib/components/diary/ArabicKeys.svelte';
	import MixedText from '$lib/components/diary/MixedText.svelte';
	import GrammarToTry from '$lib/components/diary/GrammarToTry.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// The editor starts from today's saved entry (read once); checking replaces it with the server's copy.
	const initial = untrack(() => data);
	let entry = $state<DiaryEntry | null>(initial.todayEntry);
	let body = $state(initial.todayEntry?.body ?? '');
	let dialect = $state(initial.defaultDialect);
	// The prompt being answered; null means free writing.
	let prompt = $state<string | null>(initial.prompt);
	let pickingPrompt = $state(false);

	// Writing happens full screen. It's a history entry (shallow routing), so Back closes it.
	const writing = $derived(Boolean((page.state as { diaryWriting?: boolean }).diaryWriting));

	function begin() {
		pushState('', { diaryWriting: true });
	}

	function close() {
		stopRecording();
		history.back();
	}

	$effect(() => {
		if (!writing) return;
		// The page behind doesn't scroll, and the cursor starts in the editor.
		const overflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const e = editor;
		untrack(() => e?.focus());
		const onkey = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement;
			if (e.key === 'Escape' && !addingEnglish && !pickingPrompt && !['INPUT', 'SELECT'].includes(target.tagName)) close();
		};
		window.addEventListener('keydown', onkey);
		return () => {
			document.body.style.overflow = overflow;
			window.removeEventListener('keydown', onkey);
		};
	});

	function pickPrompt(p: string | null) {
		prompt = p;
		pickingPrompt = false;
	}
	let checking = $state(false);
	let error = $state('');

	const tooLong = $derived(body.length > DIARY_MAX_CHARS);
	// Only grammar from notes in the dialect being written.
	const grammarForDialect = $derived(data.grammar.filter((g) => g.dialect === dialect));

	// Typing: the device's own keyboard, or Arabic keys (on screen, and physical keys follow
	// the Arabic layout). Either way English can go in as a chip: typed, or from "+ English word".
	let inputMode = $state<'physical' | 'virtual'>('physical');
	let editor = $state<ReturnType<typeof DiaryEditor>>();
	let addingEnglish = $state(false);
	let englishWord = $state('');

	function addEnglish(e: SubmitEvent) {
		e.preventDefault();
		editor?.insertEnglish(englishWord);
		englishWord = '';
		addingEnglish = false;
	}

	async function check() {
		editor?.normalize();
		error = '';
		checking = true;
		try {
			const res = await fetch('/api/diary-correct', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ body, dialect, prompt })
			});
			const json = await res.json();
			if (!res.ok) error = json.error ?? 'Something went wrong.';
			else entry = json.entry;
		} catch {
			error = 'Something went wrong. Check your connection and try again.';
		} finally {
			checking = false;
		}
	}

	// Saving finishes the session: the entry as it is now (edits after checking included) is
	// stored with its corrections, and the writing view closes.
	let savingEntry = $state(false);
	let justSaved = $state(false);
	const unsaved = $derived(Boolean(entry) && body.trim() !== entry?.body);

	async function saveEntry() {
		editor?.normalize();
		error = '';
		if (unsaved) {
			savingEntry = true;
			try {
				const res = await fetch('/api/diary-save', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ body })
				});
				const json = await res.json();
				if (!res.ok) {
					error = json.error ?? 'Could not save your entry. Please try again.';
					return;
				}
				entry = json.entry;
			} catch {
				error = 'Could not save your entry. Check your connection and try again.';
				return;
			} finally {
				savingEntry = false;
			}
		}
		justSaved = true;
		close();
	}

	// Voice entry: record until the learner taps Stop (pauses to think are fine), and add the words
	// to the end of the entry. Google's quick transcription takes up to a minute of audio, so the
	// recording is cut into 55-second pieces behind the scenes, each transcribed in order.
	const SEGMENT_MS = 55_000;
	// A forgotten mic doesn't record forever.
	const MAX_RECORDING_MS = 10 * 60_000;
	let stream: MediaStream | null = null;
	let recorder: MediaRecorder | null = null;
	let segmentTimer: ReturnType<typeof setTimeout> | undefined;
	let limitTimer: ReturnType<typeof setTimeout> | undefined;
	let recording = $state(false);
	let pendingPieces = $state(0);
	const transcribing = $derived(!recording && pendingPieces > 0);
	// Pieces are added in the order they were spoken.
	let transcripts: Promise<void> = Promise.resolve();

	async function transcribe(audio: Blob) {
		try {
			const form = new FormData();
			form.append('audio', new File([audio], 'diary.webm', { type: 'audio/webm' }));
			form.append('dialect', dialect);
			form.append('language', 'ar');
			const res = await fetch('/api/speech-to-text', { method: 'POST', body: form });
			const json = await res.json();
			if (res.ok && json.text) editor?.appendText(json.text);
			// A piece that was only a pause has no words; that's fine.
			else if (!res.ok) error = json.error ?? "We couldn't hear that. Try again a bit closer to the mic.";
		} catch {
			error = "We couldn't transcribe that. Please try again.";
		}
	}

	function recordPiece() {
		if (!stream) return;
		const chunks: Blob[] = [];
		const piece = new MediaRecorder(stream);
		piece.ondataavailable = (e) => {
			if (e.data.size > 0) chunks.push(e.data);
		};
		piece.onstop = () => {
			if (recording) recordPiece();
			else {
				stream?.getTracks().forEach((t) => t.stop());
				stream = null;
			}
			const audio = new Blob(chunks, { type: 'audio/webm' });
			if (!audio.size) return;
			pendingPieces++;
			transcripts = transcripts.then(() => transcribe(audio)).finally(() => pendingPieces--);
		};
		piece.start();
		recorder = piece;
		segmentTimer = setTimeout(() => piece.state === 'recording' && piece.stop(), SEGMENT_MS);
	}

	async function startRecording() {
		error = '';
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			error = 'Allow microphone access to speak your entry.';
			return;
		}
		recording = true;
		recordPiece();
		limitTimer = setTimeout(stopRecording, MAX_RECORDING_MS);
	}

	function stopRecording() {
		clearTimeout(segmentTimer);
		clearTimeout(limitTimer);
		recording = false;
		if (recorder?.state === 'recording') recorder.stop();
		else {
			stream?.getTracks().forEach((t) => t.stop());
			stream = null;
		}
	}

	onDestroy(stopRecording);

	// Sentences and words saved to the review deck this visit, by their Arabic.
	const saved = new SvelteSet<string>();
	const saving = new SvelteSet<string>();

	async function save(item: DiaryWord, itemDialect: string) {
		saving.add(item.arabic);
		try {
			const res = await fetch('/api/save-sentences', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sentences: [item], dialect: itemDialect })
			});
			if (res.ok) saved.add(item.arabic);
		} finally {
			saving.delete(item.arabic);
		}
	}

	function formatDay(dayKey: string) {
		return new Date(`${dayKey}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
	}
</script>

{#snippet saveButton(item: DiaryWord, itemDialect: string)}
	<button
		type="button"
		class="save"
		disabled={saved.has(item.arabic) || saving.has(item.arabic)}
		onclick={() => save(item, itemDialect)}
	>
		{saved.has(item.arabic) ? '✓ In review' : saving.has(item.arabic) ? 'Saving…' : '+ Review'}
	</button>
{/snippet}

{#snippet corrections(e: DiaryEntry)}
	{@const d = e.dialect as Dialect}
	{#if e.corrections}
		<ol class="sentences">
			{#each e.corrections.sentences as s, i (i)}
				{@const changed = sentenceChanged(s)}
				<li class={['sentence', { changed }]}>
					{#if changed}
						<p class="original"><MixedText text={s.original} /></p>
					{/if}
					<div class="line">
						<p class="arabic" dir="rtl">{s.corrected}</p>
						<AudioButton text={s.corrected} dialect={d} />
					</div>
					<p class="translit">{s.transliteration}</p>
					<p class="english">{s.english}</p>
					{#if changed && s.explanation}
						<p class="why">{s.explanation}</p>
					{/if}
					{#if s.natural && s.natural !== s.corrected}
						<div class="natural">
							<span class="natural-label">More natural</span>
							<div class="line">
								<p class="arabic small" dir="rtl">{s.natural}</p>
								<AudioButton text={s.natural} dialect={d} />
							</div>
						</div>
					{/if}
					<div class="actions">
						{@render saveButton({ arabic: s.corrected, transliteration: s.transliteration, english: s.english }, e.dialect)}
					</div>
				</li>
			{/each}
		</ol>
		{#if e.corrections.newWords.length}
			<h3 class="sub">New words</h3>
			<ul class="words">
				{#each e.corrections.newWords as w (w.arabic)}
					<li class="word">
						<span class="word-ar" dir="rtl">{w.arabic}</span>
						<span class="word-meta">{w.transliteration} · {w.english}</span>
						<AudioButton text={w.arabic} dialect={d} />
						{@render saveButton(w, e.dialect)}
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
{/snippet}

<div class="page">
	<header class="head">
		<p class="eyebrow">Daily Diary</p>
		<h1>Write a few lines about your day</h1>
		<p class="lede">
			Write in Arabic, and drop in English for any word you don't know yet. We'll correct it into your dialect, show
			you why, and you can send any sentence to your review deck.
		</p>
	</header>

	{#if !data.isSubscribed}
		<section class="card paywall">
			<p class="paywall-ar" dir="rtl">يوميات</p>
			<h2>Daily Diary comes with a subscription</h2>
			<p>Write about your own life a few minutes a day, get every sentence corrected, and review what you wrote.</p>
			<SubscribeButton />
		</section>
	{:else}
		<section class="card today">
			<p class="date">{formatDay(data.today)}</p>
			<p class="today-prompt">{prompt ?? 'Free write: anything on your mind'}</p>
			{#if entry?.corrections}
				<p class="status done-status">{justSaved ? '✓ Saved' : '✓ Written and checked today'}</p>
				<p class="today-preview"><MixedText text={entry.body} /></p>
				{#if unsaved}
					<p class="status">You have edits that aren't saved yet.</p>
				{/if}
			{:else if body.trim()}
				<p class="status">Started, not checked yet</p>
			{/if}
			<button type="button" class="primary begin" onclick={begin}>
				{entry?.corrections ? "Open today's entry" : body.trim() ? 'Keep writing' : 'Begin writing'}
			</button>
		</section>

		{#if data.pastEntries.length}
			<section class="past">
				<h2 class="section-title">Past entries</h2>
				{#each data.pastEntries as e (e.dayKey)}
					<details class="past-entry">
						<summary>
							<span class="past-date">{formatDay(e.dayKey)}</span>
							<span class="past-preview"><MixedText text={e.body} /></span>
						</summary>
						<p class="past-prompt">{e.prompt ?? 'Free write'}</p>
						{@render corrections(e)}
					</details>
				{/each}
			</section>
		{/if}

		{#if writing}
			<div class="writer" role="dialog" aria-modal="true" aria-label="Today's diary entry" transition:fly={{ y: 32, duration: 240 }}>
				<div class="writer-bar">
					<button type="button" class="done" onclick={close}>← Done</button>
					<p class="date">{formatDay(data.today)}</p>
					<label class="dialect">
						<span class="sr-only">Dialect</span>
						<select bind:value={dialect}>
							{#each SELECTABLE_DIALECTS as key (key)}
								<option value={key}>{getDialectInfo(key)?.flag} {getDialectInfo(key)?.shortName}</option>
							{/each}
						</select>
					</label>
				</div>
				<div class="writer-body">
			<div class="prompt-wrap">
				<p class="prompt">{prompt ?? 'Free write: anything on your mind'}</p>
				<button
					type="button"
					class="change"
					aria-expanded={pickingPrompt}
					onclick={() => (pickingPrompt = !pickingPrompt)}
				>
					{pickingPrompt ? 'Close' : 'Change prompt'}
				</button>
			</div>

			{#if pickingPrompt}
				<ul class="prompt-list" aria-label="Choose a prompt">
					<li>
						<button type="button" class={['prompt-option', { selected: prompt === null }]} onclick={() => pickPrompt(null)}>
							✍️ Free write
						</button>
					</li>
					{#each data.prompts as p (p)}
						<li>
							<button type="button" class={['prompt-option', { selected: prompt === p }]} onclick={() => pickPrompt(p)}>
								{p}
							</button>
						</li>
					{/each}
				</ul>
			{/if}

			<GrammarToTry points={grammarForDialect} />

			<div class="tools">
				<div class="modes" role="group" aria-label="How to write">
					<button type="button" class={['mode', { on: inputMode === 'physical' }]} onclick={() => (inputMode = 'physical')}>
						⌨️ My keyboard
					</button>
					<button type="button" class={['mode', { on: inputMode === 'virtual' }]} onclick={() => (inputMode = 'virtual')}>
						ع Arabic keys
					</button>
				</div>
				<button type="button" class="add-en" aria-expanded={addingEnglish} onclick={() => (addingEnglish = !addingEnglish)}>
					+ English word
				</button>
			</div>

			{#if addingEnglish}
				<form class="en-form" onsubmit={addEnglish}>
					<!-- svelte-ignore a11y_autofocus -->
					<input
						bind:value={englishWord}
						dir="ltr"
						lang="en"
						autofocus
						placeholder="A word you don't know in Arabic yet"
						aria-label="English word to add"
						onkeydown={(e) => e.key === 'Escape' && (addingEnglish = false)}
					/>
					<button type="submit" class="en-add" disabled={!englishWord.trim()}>Add</button>
				</form>
			{/if}

			<DiaryEditor
				bind:this={editor}
				initial={body}
				arabicKeys={inputMode === 'virtual'}
				disabled={checking}
				placeholder="اليوم أنا… Type English for words you don't know yet"
				onchange={(v) => (body = v)}
			/>
			{#if inputMode === 'virtual'}
				<ArabicKeys ontype={(t) => editor?.insertText(t)} onbackspace={() => editor?.deleteBackward()} />
			{/if}

			<div class="editor-foot">
				<button
					type="button"
					class={['mic', { recording }]}
					onclick={recording ? stopRecording : startRecording}
					disabled={checking || transcribing}
				>
					{recording ? '■ Stop' : transcribing ? 'Listening back…' : '🎤 Speak it'}
				</button>
				<span class={['count', { over: tooLong }]}>{body.length}/{DIARY_MAX_CHARS}</span>
				<button
					type="button"
					class="primary"
					onclick={check}
					disabled={checking || recording || transcribing || !body.trim() || tooLong}
				>
					{checking ? 'Checking…' : entry?.corrections ? 'Check again' : 'Check my entry'}
				</button>
			</div>
			{#if entry?.corrections}
				<p class="hint">Edit and check again any time. Checking again replaces these corrections.</p>
			{/if}
			{#if error}
				<p class="error" role="alert">{error}</p>
			{/if}

			{#if entry?.corrections}
				<section class="results" aria-live="polite">
					<h2 class="section-title">Your entry, corrected</h2>
					{@render corrections(entry)}
				</section>
				<div class="save-bar">
					<button
						type="button"
						class="primary"
						onclick={saveEntry}
						disabled={savingEntry || checking || recording || transcribing || !body.trim() || tooLong}
					>
						{savingEntry ? 'Saving…' : 'Save entry'}
					</button>
					<span class="hint">
						{unsaved ? 'Saves your latest edits with these corrections.' : 'Saved to your diary. Come back any time today to add more.'}
					</span>
				</div>
			{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>

<style>
	.page {
		padding: 2.5rem clamp(1rem, 3vw, 2.5rem) 4rem;
		color: var(--text1);
	}
	.head {
		margin-bottom: 1.75rem;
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
		color: var(--text2);
		line-height: 1.55;
	}

	.card {
		padding: 1.5rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	.paywall {
		text-align: center;
		padding: 2rem 1.5rem;
	}
	.paywall h2 {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.paywall p {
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

	.today {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.35rem;
	}
	.today-prompt {
		font-size: clamp(1.2rem, 3vw, 1.5rem);
		font-weight: 700;
		line-height: 1.3;
	}
	.status {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.done-status {
		color: #2e9e5b;
		font-weight: 600;
	}
	.today-preview {
		margin-top: 0.35rem;
		width: 100%;
		font-size: 1.1rem;
		line-height: 1.8;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.save-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1.5rem;
		padding-top: 1.25rem;
		border-top: 1px solid var(--tile5);
	}
	.save-bar .hint {
		margin-top: 0;
	}
	.begin {
		margin-top: 0.9rem;
		padding: 0.85rem 1.6rem;
		font-size: 1.05rem;
	}

	/* Full-screen writing */
	.writer {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		background: var(--tile1);
	}
	.writer-bar {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem clamp(1rem, 3vw, 2.5rem);
		padding-top: max(0.75rem, env(safe-area-inset-top));
		border-bottom: 1px solid var(--tile5);
	}
	.writer-bar .date {
		flex: 1;
		min-width: 0;
		text-align: center;
	}
	.done {
		padding: 0.45rem 0.9rem;
		border-radius: 0.8rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-size: 0.85rem;
		font-weight: 600;
	}
	.writer-body {
		flex: 1;
		overflow-y: auto;
		padding: 1.25rem clamp(1rem, 3vw, 2.5rem) max(3rem, env(safe-area-inset-bottom));
	}
	.writer-body > .prompt-wrap {
		margin-bottom: 1rem;
	}
	.writer :global(.editor) {
		min-height: 40vh;
	}
	.date {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}
	.prompt {
		margin-top: 0.2rem;
		font-size: 1.1rem;
		font-weight: 700;
	}
	.prompt-wrap {
		min-width: 0;
	}
	.change {
		margin-top: 0.3rem;
		font-size: 0.8rem;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
		color: var(--text2);
	}
	.prompt-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		max-height: 16rem;
		overflow-y: auto;
		margin-bottom: 1rem;
		padding: 0.25rem 0;
	}
	.prompt-option {
		padding: 0.4rem 0.8rem;
		border-radius: 999px;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-size: 0.85rem;
		text-align: left;
	}
	.prompt-option.selected {
		border-color: #22c55e;
		background: rgba(34, 197, 94, 0.12);
		font-weight: 600;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}
	.add-en {
		padding: 0.45rem 0.9rem;
		border-radius: 0.9rem;
		border: 2px solid rgba(14, 165, 233, 0.45);
		background: rgba(14, 165, 233, 0.1);
		font-size: 0.85rem;
		font-weight: 600;
	}
	.en-form {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}
	.en-form input {
		flex: 1;
		min-width: 0;
		padding: 0.55rem 0.8rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
	}
	.en-add {
		padding: 0.55rem 1rem;
		border-radius: 0.7rem;
		background: #0ea5e9;
		color: #fff;
		font-weight: 600;
	}
	.past-preview :global(.mixed) {
		white-space: nowrap;
	}
	.modes {
		display: inline-flex;
		gap: 0.25rem;
		padding: 0.25rem;
		border-radius: 0.9rem;
		background: var(--tile2);
		border: 2px solid var(--tile5);
	}
	.mode {
		padding: 0.4rem 0.85rem;
		border-radius: 0.65rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.mode.on {
		background: var(--tile4);
		color: var(--text1);
	}
	.dialect select {
		padding: 0.4rem 0.6rem;
		border-radius: 0.6rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-size: 0.85rem;
		font-weight: 600;
	}
	.editor-foot {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.85rem;
	}
	.count {
		margin-left: auto;
		font-size: 0.8rem;
		color: var(--text2);
	}
	.count.over {
		color: #d65745;
		font-weight: 700;
	}
	.mic {
		padding: 0.6rem 1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-weight: 600;
	}
	.mic.recording {
		border-color: #d65745;
		color: #d65745;
	}
	.primary {
		padding: 0.7rem 1.2rem;
		border-radius: 0.9rem;
		font-weight: 600;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
		transition: transform 0.14s ease, box-shadow 0.14s ease;
	}
	.primary:active:not(:disabled) {
		transform: translateY(4px);
		box-shadow: 0 0 0 #15803d;
	}
	button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.hint {
		margin-top: 0.75rem;
		font-size: 0.8rem;
		color: var(--text2);
	}
	.error {
		margin-top: 0.75rem;
		font-size: 0.9rem;
		color: #d65745;
	}

	.section-title {
		margin: 2rem 0 0.75rem;
		font-size: 1.15rem;
		font-weight: 700;
	}
	.sentences {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.sentence {
		padding: 1rem 1.1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		border-left-width: 5px;
		border-left-color: #2e9e5b;
		background: var(--tile3);
	}
	.sentence.changed {
		border-left-color: #f59e0b;
	}
	.original {
		margin-bottom: 0.4rem;
		font-size: 0.95rem;
		color: var(--text2);
		text-decoration: line-through;
		text-decoration-color: rgba(214, 87, 69, 0.6);
	}
	.line {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4rem;
	}
	.arabic {
		font-size: 1.5rem;
		font-weight: 600;
		line-height: 1.6;
		text-align: right;
	}
	.arabic.small {
		font-size: 1.2rem;
	}
	.translit {
		margin-top: 0.2rem;
		font-size: 0.9rem;
		font-style: italic;
		color: var(--text2);
	}
	.english {
		margin-top: 0.15rem;
	}
	.why {
		margin-top: 0.6rem;
		padding: 0.55rem 0.75rem;
		border-radius: 0.6rem;
		background: rgba(245, 158, 11, 0.12);
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.natural {
		margin-top: 0.6rem;
		padding-top: 0.6rem;
		border-top: 1px dashed var(--tile5);
	}
	.natural-label {
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--text2);
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 0.6rem;
	}
	.save {
		padding: 0.3rem 0.75rem;
		border-radius: 999px;
		border: 2px solid var(--tile5);
		font-size: 0.8rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.sub {
		margin: 1.5rem 0 0.6rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--text2);
	}
	.words {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.word {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 0.9rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	.word-ar {
		font-size: 1.25rem;
		font-weight: 600;
	}
	.word-meta {
		flex: 1;
		min-width: 0;
		font-size: 0.85rem;
		color: var(--text2);
	}

	.past-entry {
		margin-bottom: 0.6rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
	}
	.past-entry summary {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		cursor: pointer;
		list-style: none;
	}
	.past-date {
		font-weight: 700;
	}
	.past-preview {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text2);
	}
	.past-prompt {
		margin: 0.75rem 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
</style>
