<script lang="ts">
	import { untrack, type ComponentProps } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import type { Dialect } from '$lib/types/index';
	import ArabicWordDisplay from '$lib/components/dialect-shared/story/components/ArabicWordDisplay.svelte';
	import DefinitionModal from '$lib/components/dialect-shared/sentences/DefinitionModal.svelte';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import InlineAudioButton from '$lib/components/InlineAudioButton.svelte';
	import StoryAudioButton from '$lib/components/StoryAudioButton.svelte';
	import PaywallModal from '$lib/components/PaywallModal.svelte';
	import SignatureWord from '$lib/components/SignatureWord.svelte';
	import TodayNext from '$lib/components/TodayNext.svelte';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { sentenceHasValidTashkeel } from '$lib/helpers/story-sentences';
	import { userXp, userLevel } from '$lib/store/xp-store';
	import { showXpToast } from '$lib/helpers/toast-helpers';
	import { LEVEL_TIERS } from '$lib/helpers/xp-levels';
	import { hapticSuccess } from '$lib/helpers/haptics';
	import { trackEvent } from '$lib/analytics';

	type StorySentence = {
		arabic: { text: string; speaker?: string };
		arabicTashkeel?: { text: string };
		english: { text: string };
		transliteration: { text: string };
		wordAlignments?: ComponentProps<typeof ArabicWordDisplay>['sentence']['wordAlignments'];
	};
	type VocabWord = { arabic: string; english: string; transliteration: string };
	type QuizQuestion = {
		question: string;
		options: { id: string; text: string; isCorrect: boolean }[];
		optionLanguage?: 'arabic' | 'english';
		hint?: { arabic?: string; transliteration?: string };
	};

	interface Props {
		title: { arabic?: string; english?: string };
		sentences: StorySentence[];
		keyVocab: VocabWord[];
		/** Dictionary entry links for key words, keyed by their Arabic. */
		vocabHrefs?: Record<string, string>;
		quiz: { questions?: QuizQuestion[] } | null;
		dialect: Dialect;
		difficulty: string;
		storyId: string;
		canReadFull: boolean;
		userId: string | null;
		savedWords: Set<string>;
		initialStep?: number;
		completed?: boolean;
		onClose: () => void;
		onReadAsPage: () => void;
	}

	let {
		title,
		sentences,
		keyVocab,
		vocabHrefs = {},
		quiz,
		dialect,
		difficulty,
		storyId,
		canReadFull,
		userId,
		savedWords,
		initialStep = 0,
		completed = false,
		onClose,
		onReadAsPage
	}: Props = $props();

	const accent = $derived(dialectAccent(dialect));
	const dialectName = $derived(getDialectInfo(dialect)?.name ?? dialect);

	// Cover, one step per sentence, the quiz (subscribers), then the done screen.
	type Step =
		| { kind: 'cover' }
		| { kind: 'sentence'; i: number }
		| { kind: 'quiz'; i: number }
		| { kind: 'done' };
	const questions = $derived(canReadFull ? (quiz?.questions ?? []) : []);
	const steps = $derived<Step[]>([
		{ kind: 'cover' },
		...sentences.map((_, i) => ({ kind: 'sentence' as const, i })),
		...questions.map((_, i) => ({ kind: 'quiz' as const, i })),
		{ kind: 'done' }
	]);

	// Seed from the resume position once; navigation is local after that.
	let stepIndex = $state(untrack(() => Math.max(0, Math.min(initialStep, steps.length - 2))));
	const step = $derived(steps[stepIndex]);
	const progress = $derived(Math.round((stepIndex / (steps.length - 1)) * 100));

	// Translation lines, toggled from the bottom bar. English is per sentence, so each
	// new sentence starts without it; transliteration and tashkeel stay as set.
	let showTransliteration = $state(false);
	// On by default when the story has usable tashkeel; the toggle only shows in that case.
	let showTashkeel = $state(untrack(() => sentences.some((s) => sentenceHasValidTashkeel(s))));
	const revealed = new SvelteSet<number>();
	const hasTashkeel = $derived(sentences.some((s) => sentenceHasValidTashkeel(s)));

	// Quiz answers, keyed by question index.
	let answers = $state<Record<number, { selected: string | null; checked: boolean }>>({});
	const answerFor = (i: number) => answers[i] ?? { selected: null, checked: false };
	const correctCount = $derived(
		questions.filter((q, i) => {
			const a = answers[i];
			return a?.checked && q.options.find((o) => o.id === a.selected)?.isCorrect;
		}).length
	);

	// Word definitions, same flow as the story page.
	let activeWord = $state<ComponentProps<typeof DefinitionModal>['activeWordObj'] | null>(null);
	let isPaywallOpen = $state(false);

	// Only the reader scrolls while it's open.
	$effect(() => {
		const prev = document.body.style.overflow;
		const prevOverscroll = document.documentElement.style.overscrollBehavior;
		document.body.style.overflow = 'hidden';
		document.documentElement.style.overscrollBehavior = 'none';
		return () => {
			document.body.style.overflow = prev;
			document.documentElement.style.overscrollBehavior = prevOverscroll;
		};
	});

	function saveProgress() {
		if (!userId) return;
		fetch('/api/user-preferences/last-content', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				last_content_type: 'stories',
				last_content_id: storyId,
				last_content_position: stepIndex,
				last_content_dialect: dialect
			})
		}).catch(() => {});
	}

	let mainEl = $state<HTMLElement>();

	function goTo(index: number) {
		const next = Math.max(0, Math.min(index, steps.length - 1));
		if (next === stepIndex) return;
		activeWord = null;
		stepIndex = next;
		mainEl?.scrollTo({ top: 0 });
		if (steps[next].kind === 'done') {
			hapticSuccess();
			awardXp();
		} else {
			saveProgress();
		}
	}
	const goNext = () => goTo(stepIndex + 1);
	const goBack = () => goTo(stepIndex - 1);

	// The story_complete award the page's "Mark as Done" gave, now on reaching the end.
	let xpAwarded = $state(untrack(() => completed));
	async function awardXp() {
		if (xpAwarded || !userId || !canReadFull) return;
		xpAwarded = true;
		try {
			const res = await fetch('/api/award-xp', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ eventType: 'story_complete', storyId })
			});
			const result = await res.json();
			if (result.success) {
				trackEvent('story_completed', {
					story_id: storyId,
					xp_awarded: result.xpAwarded,
					leveled_up: result.leveledUp
				});
				userXp.set(result.newTotalXp);
				if (result.leveledUp) userLevel.set(result.newLevel);
				const tier = LEVEL_TIERS.find((t) => t.level === result.newLevel)?.title;
				showXpToast(result.xpAwarded, result.leveledUp, result.newLevel, tier);
			}
		} catch {
			// non-critical
		}
	}

	let wordsSaved = $state(false);
	async function saveWords() {
		if (wordsSaved) return;
		try {
			const res = await fetch('/api/save-sentences', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sentences: keyVocab, dialect })
			});
			const result = await res.json();
			if (result.success) wordsSaved = true;
		} catch {
			// non-critical
		}
	}

	function pickOption(qi: number, id: string) {
		if (answerFor(qi).checked) return;
		answers[qi] = { selected: id, checked: false };
	}
	function checkAnswer(qi: number) {
		const a = answerFor(qi);
		if (!a.selected || a.checked) return;
		answers[qi] = { ...a, checked: true };
		const isCorrect = !!questions[qi].options.find((o) => o.id === a.selected)?.isCorrect;
		trackEvent('story_quiz_answer_submitted', { story_id: storyId, question_index: qi, is_correct: isCorrect });
	}

	// Play all: follow the audio from sentence to sentence.
	function followAudio(index: number | null) {
		if (index !== null) goTo(index + 1);
	}

	function onKeydown(e: KeyboardEvent) {
		if (activeWord || isPaywallOpen) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, [contenteditable="true"]')) return;
		const reading = step.kind === 'cover' || step.kind === 'sentence';
		if (e.key === 'ArrowRight' && reading) {
			e.preventDefault();
			goNext();
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			goBack();
		} else if (e.key === ' ' && reading && target?.tagName !== 'BUTTON') {
			e.preventDefault();
			goNext();
		}
	}

	// Swipe between sentences on touch screens. Only quick flicks count: a long press
	// followed by a drag is the word display's drag-to-select (long press is 250ms).
	const SWIPE_MAX_MS = 350;
	let swipeStart: { x: number; y: number; t: number } | null = null;
	function onPointerDown(e: PointerEvent) {
		swipeStart = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp };
	}
	function onPointerUp(e: PointerEvent) {
		if (!swipeStart || activeWord) return;
		const dx = e.clientX - swipeStart.x;
		const dy = e.clientY - swipeStart.y;
		const dt = e.timeStamp - swipeStart.t;
		swipeStart = null;
		if (dt > SWIPE_MAX_MS) return;
		if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		if (step.kind !== 'cover' && step.kind !== 'sentence') return;
		if (dx < 0) goNext();
		else goBack();
	}

	const lastSentenceStep = $derived(sentences.length);
	const coverVocab = $derived(keyVocab.slice(0, 6));
	const signature = $derived(keyVocab[0] ?? null);
</script>

<svelte:window onkeydown={onKeydown} />

<div
	class="overlay"
	role="dialog"
	aria-modal="true"
	aria-label="Story reader"
	style="--accent:{accent.accent}; --deep:{accent.deep};"
>
	<header class="bar">
		<button class="icon-btn" onclick={onClose} aria-label="Close story">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
		</button>
		<div class="track"><div class="fill" style="width:{progress}%"></div></div>
		{#if step.kind === 'sentence'}
			<div class="count">{step.i + 1}<span>/{sentences.length}</span></div>
		{/if}
	</header>

	<div class="toolbar">
		<span class="title">{title.english}</span>
		<div class="spacer"></div>
		<StoryAudioButton {dialect} {storyId} {sentences} onSentenceChange={followAudio} />
	</div>

	<main class="body" bind:this={mainEl} onpointerdown={onPointerDown} onpointerup={onPointerUp}>
		{#key stepIndex}
			<div class="step">
				{#if step.kind === 'cover'}
					<div class="cover">
						<div class="chips">
							<span class="chip">{dialectName}</span>
							<span class="chip">{difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}</span>
							<span class="chip">{sentences.length} sentences</span>
						</div>
						<h1 class="cover-ar" dir="rtl">{title.arabic}</h1>
						<p class="cover-en">{title.english}</p>
						{#if coverVocab.length}
							<h2 class="eyebrow">Words you'll meet</h2>
							<ul class="vocab">
								{#each coverVocab as word (word.arabic)}
									<li class="vocab-item">
										<span class="vocab-ar" dir="rtl">{word.arabic}</span>
										{#if vocabHrefs[word.arabic]}
											<a class="vocab-en vocab-link" href={vocabHrefs[word.arabic]}>{word.english}</a>
										{:else}
											<span class="vocab-en">{word.english}</span>
										{/if}
										<InlineAudioButton text={word.arabic} {dialect} />
									</li>
								{/each}
							</ul>
						{/if}
						<button class="link" onclick={onReadAsPage}>Read as one page instead</button>
					</div>
				{:else if step.kind === 'sentence'}
					{@const s = sentences[step.i]}
					{@const englishOn = revealed.has(step.i)}
					<div class="reading">
						{#each sentences.slice(Math.max(0, step.i - 2), step.i) as prev, pi (pi)}
							<p class="prev" dir="rtl">{prev.arabic.text}</p>
						{/each}
						<div class="card">
							{#if s.arabic.speaker}<p class="speaker">{s.arabic.speaker}</p>{/if}
							{#if !s.wordAlignments?.length && showTransliteration}
								<p class="translit">{s.transliteration.text}</p>
							{/if}
							<ArabicWordDisplay
								sentence={s}
								setActiveWord={(w) => (activeWord = w)}
								{dialect}
								showEnglish={englishOn}
								showTransliteration={showTransliteration}
								showTashkeel={showTashkeel && sentenceHasValidTashkeel(s)}
								{savedWords}
							/>
							<div class="card-foot">
								<AudioButton text={s.arabic.text} {dialect} />
							</div>
						</div>
						{#if step.i === 0}
							<p class="tip">Tap any word to see what it means.</p>
						{/if}
					</div>
				{:else if step.kind === 'quiz'}
					{@const q = questions[step.i]}
					{@const a = answerFor(step.i)}
					{@const isArabic = q.optionLanguage === 'arabic' || !q.optionLanguage}
					<div class="quiz">
						<p class="eyebrow">Question {step.i + 1} of {questions.length}</p>
						<h2 class="question">{q.question}</h2>
						<div class="options">
							{#each q.options as opt, oi (opt.id)}
								{@const picked = a.selected === opt.id}
								<button
									class={[
										'option',
										{
											picked: picked && !a.checked,
											right: a.checked && opt.isCorrect,
											wrong: a.checked && picked && !opt.isCorrect
										}
									]}
									disabled={a.checked}
									onclick={() => pickOption(step.i, opt.id)}
								>
									<span class="letter">{String.fromCharCode(65 + oi)}</span>
									<span class="opt-text" dir={isArabic ? 'rtl' : 'ltr'}>{opt.text}</span>
									{#if isArabic}<InlineAudioButton text={opt.text} {dialect} />{/if}
								</button>
							{/each}
						</div>
						{#if a.checked && (q.hint?.arabic || q.hint?.transliteration)}
							<div class="hint">
								{#if q.hint.arabic}<p class="hint-ar" dir="rtl">{q.hint.arabic}</p>{/if}
								{#if q.hint.transliteration}<p class="hint-tr">{q.hint.transliteration}</p>{/if}
							</div>
						{/if}
					</div>
				{:else}
					<div class="done">
						{#if signature}
							<SignatureWord
								arabic={signature.arabic}
								transliteration={signature.transliteration}
								english={signature.english}
								caption="Your word from this story"
							/>
						{:else}
							<SignatureWord arabic="أحسنت" english="Well done" />
						{/if}
						<h2>Story finished</h2>
						{#if questions.length}
							<p>You got {correctCount} of {questions.length} questions right.</p>
						{/if}
						{#if canReadFull}
							{#if userId && keyVocab.length}
								<button class="ghost wide" onclick={saveWords} disabled={wordsSaved}>
									{wordsSaved ? 'Saved to your review deck' : `Save ${keyVocab.length} words to review`}
								</button>
							{/if}
							<TodayNext justFinished="story" />
						{:else if !userId}
							<p>Create a free account to hear every sentence, take the quiz, and save these words to your review deck.</p>
							<div class="row">
								<a class="ghost wide" href={resolve('/login')}>Log in</a>
								<a class="ghost wide" href={resolve('/signup')}>Sign up free</a>
							</div>
						{:else}
							<p>Subscribe to hear every sentence, take the quiz, earn XP and track your progress.</p>
							<button class="ghost wide" onclick={() => (isPaywallOpen = true)}>Subscribe</button>
						{/if}
					</div>
				{/if}
			</div>
		{/key}
	</main>

	<!-- The step's action stays pinned to the bottom, within thumb reach. -->
	<footer class="actions">
		<div class="actions-inner">
			{#if step.kind === 'cover'}
				<button class="primary" onclick={goNext}>Start reading</button>
			{:else if step.kind === 'sentence'}
				{@const englishOn = revealed.has(step.i)}
				<div class="line-toggles" role="group" aria-label="Show translation lines">
					<button
						class={['line', { on: englishOn }]}
						aria-pressed={englishOn}
						onclick={() => (englishOn ? revealed.delete(step.i) : revealed.add(step.i))}
					>English</button>
					<button
						class={['line', { on: showTransliteration }]}
						aria-pressed={showTransliteration}
						onclick={() => (showTransliteration = !showTransliteration)}
					>Transliteration</button>
					{#if hasTashkeel}
						<button
							class={['line', { on: showTashkeel }]}
							aria-pressed={showTashkeel}
							onclick={() => (showTashkeel = !showTashkeel)}
						>Tashkeel <span dir="rtl">حَ</span></button>
					{/if}
				</div>
				<button class="back" onclick={goBack} aria-label="Previous sentence">‹</button>
				<button class="primary" onclick={goNext}>
					{stepIndex === lastSentenceStep ? (questions.length ? 'Start the quiz' : 'Finish') : 'Next'}
				</button>
			{:else if step.kind === 'quiz'}
				{@const a = answerFor(step.i)}
				<button class="back" onclick={goBack} aria-label="Back">‹</button>
				{#if a.checked}
					<button class="primary" onclick={goNext}>Continue</button>
				{:else}
					<button class="primary" onclick={() => checkAnswer(step.i)} disabled={!a.selected}>Check</button>
				{/if}
			{:else}
				<button class="back" onclick={goBack} aria-label="Back">‹</button>
				<button class="primary" onclick={onClose}>Back to stories</button>
			{/if}
		</div>
	</footer>
</div>

{#if activeWord}
	<DefinitionModal activeWordObj={activeWord} isModalOpen={true} closeModal={() => (activeWord = null)} {dialect} />
{/if}

<PaywallModal isOpen={isPaywallOpen} handleCloseModal={() => (isPaywallOpen = false)} source="story" />

<style>
	/* Shell copied from LessonPlayerV2 so stories and lessons feel the same. */
	.overlay {
		--go: #22c55e;
		--go-deep: #15803d;
		position: fixed;
		inset: 0;
		z-index: 60;
		height: 100dvh;
		display: flex;
		flex-direction: column;
		padding-top: env(safe-area-inset-top);
		background: var(--tile2);
		color: var(--text1);
		font-family: 'ReadexPro', system-ui, sans-serif;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.85rem 1.1rem;
	}
	.icon-btn {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		color: var(--text2);
		cursor: pointer;
	}
	.icon-btn:hover {
		color: var(--text1);
		border-color: var(--tile6);
	}
	.icon-btn svg {
		width: 1.05rem;
		height: 1.05rem;
	}
	.track {
		flex: 1;
		height: 0.75rem;
		overflow: hidden;
		border-radius: 100px;
		background: var(--tile4);
	}
	.fill {
		height: 100%;
		border-radius: 100px;
		background: var(--accent);
		transition: width 0.45s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.count {
		font-variant-numeric: tabular-nums;
		font-size: 0.95rem;
		font-weight: 600;
	}
	.count span {
		font-weight: 500;
		color: var(--text2);
	}
	.toolbar {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0 1.1rem 0.75rem;
	}
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.spacer {
		flex: 1;
	}
	.ghost {
		padding: 0.35rem 0.9rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		text-align: center;
	}
	.ghost:hover {
		border-color: var(--tile6);
		color: var(--text1);
	}
	.ghost:disabled {
		cursor: default;
		opacity: 0.7;
	}
	.ghost.wide {
		padding: 0.7rem 1.2rem;
		font-size: 0.95rem;
	}

	.body {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1rem 1.1rem 1.5rem;
		touch-action: pan-y;
	}
	.step {
		max-width: 640px;
		margin: 0 auto;
		animation: stepIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	@keyframes stepIn {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	.eyebrow {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}

	/* Cover */
	.cover {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		padding-top: 1.5rem;
		text-align: center;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem;
	}
	.chip {
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.2rem 0.7rem;
		border-radius: 100px;
		background: color-mix(in srgb, var(--accent) 16%, var(--tile3));
	}
	.cover-ar {
		font-size: 2.4rem;
		font-weight: 600;
		line-height: 1.4;
	}
	.cover-en {
		font-size: 1.15rem;
		color: var(--text2);
		margin-bottom: 1rem;
	}
	.vocab {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		width: 100%;
	}
	.vocab-item {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 0.8rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		text-align: left;
	}
	.vocab-ar {
		font-size: 1.3rem;
		font-weight: 600;
	}
	.vocab-en {
		flex: 1;
		min-width: 0;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.vocab-link {
		text-decoration: underline;
		text-decoration-color: var(--tile5);
	}
	.vocab-link:hover {
		color: var(--text1);
	}
	.link {
		margin-top: 0.75rem;
		font-size: 0.85rem;
		color: var(--text2);
		text-decoration: underline;
		cursor: pointer;
	}

	/* Sentence */
	.reading {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		padding-top: 0.5rem;
	}
	.prev {
		font-size: 1.4rem;
		line-height: 1.7;
		color: var(--text2);
		opacity: 0.55;
	}
	.card {
		padding: 1.4rem 1.2rem 1rem;
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		box-shadow: 0 4px 0 var(--tile5);
		font-size: 1.15rem;
	}
	.speaker {
		margin-bottom: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.translit {
		margin-bottom: 0.5rem;
		text-align: center;
		font-style: italic;
		color: var(--text2);
	}
	.card-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 1rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--tile5);
	}
	.tip {
		text-align: center;
		font-size: 0.85rem;
		color: var(--text2);
	}

	/* Quiz */
	.quiz {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		padding-top: 1rem;
	}
	.question {
		font-size: 1.35rem;
		font-weight: 600;
		line-height: 1.35;
	}
	.options {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.option {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		color: var(--text1);
		text-align: start;
		cursor: pointer;
	}
	.option:disabled {
		cursor: default;
	}
	.option.picked {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--tile3));
	}
	.option.right {
		border-color: var(--go);
		background: color-mix(in srgb, var(--go) 18%, var(--tile3));
	}
	.option.wrong {
		border-color: #ef4444;
		background: color-mix(in srgb, #ef4444 14%, var(--tile3));
	}
	.letter {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 0.5rem;
		background: var(--tile4);
		font-size: 0.8rem;
		font-weight: 600;
	}
	.opt-text {
		flex: 1;
		font-size: 1.05rem;
		font-weight: 500;
	}
	.hint {
		padding: 0.8rem 1rem;
		border-radius: 0.9rem;
		background: var(--tile3);
		line-height: 1.5;
	}
	.hint-ar {
		font-size: 1.15rem;
	}
	.hint-tr {
		font-style: italic;
		color: var(--text2);
	}

	/* Done */
	.done {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
		max-width: 460px;
		margin: 2rem auto 0;
		text-align: center;
	}
	.done h2 {
		font-size: 1.7rem;
		font-weight: 600;
	}
	.done p {
		line-height: 1.6;
		color: var(--text2);
	}
	.row {
		display: flex;
		gap: 0.6rem;
	}

	/* Bigger Arabic than the word display's defaults; the reader shows one sentence at a time. */
	.card :global(button[data-word-index]) {
		font-size: 2rem;
		line-height: 1.5;
	}
	.card :global(button[data-word-index] > span:last-child) {
		font-size: 2rem;
		line-height: 1.5;
	}
	@media (min-width: 640px) {
		.card :global(button[data-word-index]),
		.card :global(button[data-word-index] > span:last-child) {
			font-size: 2.5rem;
		}
	}

	/* Translation-line toggles in the bottom bar */
	.line-toggles {
		display: flex;
		gap: 0.5rem;
		width: 100%;
	}
	.line {
		flex: 1;
		padding: 0.55rem 0.5rem;
		border-radius: 0.8rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition:
			background 0.15s ease,
			color 0.15s ease,
			border-color 0.15s ease;
	}
	.line.on {
		border-color: var(--accent);
		background: var(--accent);
		color: #fff;
	}

	/* Bottom action bar */
	.actions {
		border-top: 2px solid var(--tile4);
		background: var(--tile2);
		padding: 0.75rem 1.1rem calc(0.75rem + env(safe-area-inset-bottom));
	}
	.actions-inner {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		max-width: 640px;
		margin: 0 auto;
	}
	.primary {
		flex: 1;
		padding: 0.95rem 1.2rem;
		border-radius: 1rem;
		font-size: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go);
		box-shadow: 0 4px 0 var(--go-deep);
		cursor: pointer;
		transition:
			transform 0.14s ease,
			box-shadow 0.14s ease;
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: 0 0 0 var(--go-deep);
	}
	.primary:disabled {
		cursor: default;
		opacity: 0.5;
		transform: none;
	}
	.back {
		flex-shrink: 0;
		width: 3.4rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 1.6rem;
		color: var(--text2);
		cursor: pointer;
	}
	button:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}

	@media (max-width: 560px) {
		.title {
			display: none;
		}
		.vocab {
			grid-template-columns: 1fr;
		}
		.cover-ar {
			font-size: 2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.step {
			animation: none;
		}
		.fill,
		.primary {
			transition: none;
		}
	}
</style>
