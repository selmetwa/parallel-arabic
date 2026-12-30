<script lang="ts">
	import { untrack } from 'svelte';
	import { type Dialect } from '$lib/types/index';
	import type { GeneratedLessonV2, SentenceItem } from '$lib/schemas/lesson-v2-schema';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import SpeakSentence from '$lib/components/dialect-shared/speak/SpeakSentence.svelte';
	import ArabicWordDisplay from '$lib/components/dialect-shared/story/components/ArabicWordDisplay.svelte';
	import DefinitionModal from '$lib/components/dialect-shared/sentences/DefinitionModal.svelte';
	import LessonGrammarSheet from '$lib/components/grammar/LessonGrammarSheet.svelte';
	import { grammarForLesson } from '$lib/data/grammar/lesson-notes';
	import LessonTutorStep from '$lib/components/lesson-v2/LessonTutorStep.svelte';
	import LessonMcqStep from '$lib/components/lesson-v2/LessonMcqStep.svelte';
	import LessonReorderStep from '$lib/components/lesson-v2/LessonReorderStep.svelte';
	import { fitVisualViewport } from '$lib/actions/fit-visual-viewport';
	import LessonWriteStep from '$lib/components/lesson-v2/LessonWriteStep.svelte';
	import LessonSayLine from '$lib/components/lesson-v2/LessonSayLine.svelte';
	import LessonRespondStep from '$lib/components/lesson-v2/LessonRespondStep.svelte';
	import GuidedLesson from '$lib/components/lesson-v2/GuidedLesson.svelte';
	import LessonConversationStep from '$lib/components/lesson-v2/LessonConversationStep.svelte';
	import { SPEAK_PREFIX } from '$lib/constants/lesson-tracks';
	import { trackEvent } from '$lib/analytics';
	import LessonLetterStep from '$lib/components/lesson-v2/LessonLetterStep.svelte';
	import { userXp, userLevel } from '$lib/store/xp-store';
	import { showXpToast } from '$lib/helpers/toast-helpers';
	import { LEVEL_TIERS } from '$lib/helpers/xp-levels';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import SignatureWord from '$lib/components/SignatureWord.svelte';
	import { hapticSuccess } from '$lib/helpers/haptics';
	import TodayNext from '$lib/components/TodayNext.svelte';
	import { inTodayFlow } from '$lib/helpers/today-flow';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import WelcomeBanner from '$lib/components/WelcomeBanner.svelte';

	interface Props {
		lesson: GeneratedLessonV2;
		onClose: () => void;
		onLessonComplete?: (nextLessonId?: string) => void | Promise<void>;
		/** Saves the resume step somewhere other than the account's last-content slot (tutor-notes lessons). */
		onProgress?: (step: number) => void;
		user?: { id: string } | null;
		initialStep?: number;
		/** Classroom grading: each graded step's first answer. `arabic` is the Arabic the step tests. */
		onResult?: (r: { prompt: string; expected: string; arabic: string; given: string; correct: boolean }) => void;
		/** One-time banner after starting a trial or subscribing (?welcome=). */
		welcome?: { title: string; detail: string } | null;
		onWelcomeDismiss?: () => void;
		/** The course's next lesson: the completion screen offers it instead of going back. */
		nextLesson?: { title: string } | null;
		onNext?: () => Promise<void>;
		/** The next lesson needs a subscription: the completion screen offers the trial. */
		nextLocked?: boolean;
	}

	let {
		lesson,
		onClose,
		onLessonComplete,
		onProgress,
		user,
		initialStep,
		onResult,
		welcome = null,
		onWelcomeDismiss,
		nextLesson = null,
		onNext,
		nextLocked = false
	}: Props = $props();

	/** Wraps a step's own result with what it asked, for onResult. */
	const report = (prompt: string, expected: string, arabic: string) =>
		onResult ? (r: { correct: boolean; given: string }) => onResult({ prompt, expected, arabic, ...r }) : undefined;

	let dialect = $derived(lesson.dialect as Dialect);
	// The dialect's accent, as on its learning path. Step components inherit it.
	let accent = $derived(dialectAccent(lesson.dialect));

	// Seed the step index from the prop once; subsequent navigation is local.
	// Clamped: a saved position can point past the end after a lesson is rebuilt shorter.
	// A position past the end was saved in a longer version of this lesson: start over.
	let currentStepIndex = $state(
		untrack(() => ((initialStep ?? 0) < lesson.steps.length ? Math.max(0, initialStep ?? 0) : 0))
	);
	let currentStep = $derived(lesson.steps[currentStepIndex]);
	let totalSteps = $derived(lesson.steps.length);
	let progress = $derived(Math.round(((currentStepIndex + 1) / totalSteps) * 100));
	let showCongratulations = $state(false);
	/** Today's path leads on from here (TodayNext), so the course's own next lesson stays out of the way. */
	let inFlow = $state(false);
	let leaving = $state(false);

	// The word that writes itself out on the completion screen: the lesson's first new word.
	let signatureWord = $derived.by(() => {
		for (const step of lesson.steps) {
			if (step.type === 'vocab-intro' && step.items.length) return step.items[0];
		}
		return null;
	});

	// A short label for the current step, shown in the header eyebrow.
	const STEP_LABELS: Record<string, string> = {
		guided: '',
		content: 'Learn',
		'vocab-intro': 'New words',
		'multiple-choice': 'Quiz',
		// Typing steps are played as reorder too: learners skipped the keyboard.
		typing: 'Build',
		reorder: 'Build',
		translate: 'Translate',
		speaking: 'Speak',
		reading: 'Read',
		'tutor-conversation': 'Converse',
		respond: 'Respond',
		conversation: 'Conversation',
		'letter-intro': 'New letter',
		'letter-quiz': 'Quiz'
	};
	let stepLabel = $derived.by(() => {
		if (!currentStep) return '';
		if (currentStep.type === 'typing' && lesson.writing) return 'Write';
		if (currentStep.type === 'translate' && currentStep.audioOnly) return 'Listen';
		if (currentStep.type === 'tutor-conversation' && isSpeaking) return 'Role-play';
		return STEP_LABELS[currentStep.type] ?? '';
	});

	// Speaking-track lessons: all listening and speaking, tracked as `speak:<topicId>`.
	let isSpeaking = $derived(lesson.track === 'speaking');
	// Speaking lessons led by the voice tutor: every step is a section it plays by itself.
	let guidedSteps = $derived(lesson.steps.filter((s) => s.type === 'guided'));
	let progressTopicId = $derived(isSpeaking ? `${SPEAK_PREFIX}${lesson.topicId}` : lesson.topicId);

	/** Where in the lesson they are, for analytics. */
	const stepProps = () => ({
		lesson_id: lesson.topicId,
		dialect: lesson.dialect,
		track: isSpeaking ? 'speaking' : 'lessons',
		step_index: currentStepIndex,
		total_steps: totalSteps,
		step_type: currentStep?.type ?? null
	});

	// Speaking course: one event per step, so drop-off shows step by step even when they close the tab.
	$effect(() => {
		if (isSpeaking && currentStep) untrack(() => trackEvent('speaking_step_viewed', stepProps()));
	});

	// Tutor-notes lessons are the learner's own; they have no curriculum level.
	let isTutorLesson = $derived(lesson.topicId.startsWith('tutor-'));
	// Word-only writing steps ("write it in Arabic") vs whole sentences.
	let vocabGlosses = $derived(new Set(lesson.vocab.map((v) => v.english)));

	// The grammar the lesson teaches: shown before step 1, then one tap away.
	let grammarTopics = $derived(grammarForLesson(lesson.topicId, lesson.dialect));
	let grammarIntro = $state(
		untrack(
			() =>
				(initialStep ?? 0) === 0 &&
				lesson.steps[0]?.type !== 'guided' &&
				grammarForLesson(lesson.topicId, lesson.dialect).length > 0
		)
	);
	let grammarOpen = $state(untrack(() => grammarIntro));

	// Global interlinear toggles (per-word English / transliteration / tashkeel).
	let showEnglish = $state(false);
	let showTransliteration = $state(readToggle('lesson-show-translit'));
	let showTashkeel = $state(readToggle('lesson-show-tashkeel'));

	// Transliteration and tashkeel default on; turning one off is remembered on this device.
	function readToggle(key: string): boolean {
		try {
			return localStorage.getItem(key) !== 'off';
		} catch {
			return true;
		}
	}
	$effect(() => {
		const values = { 'lesson-show-translit': showTransliteration, 'lesson-show-tashkeel': showTashkeel };
		try {
			for (const [key, on] of Object.entries(values)) localStorage.setItem(key, on ? 'on' : 'off');
		} catch {
			// Storage blocked: the toggles still work for this lesson.
		}
	});

	/** With tashkeel off, blank arabicTashkeel so every display falls back to the clean `arabic`. */
	function tk<T extends { arabicTashkeel?: string }>(s: T): T {
		return showTashkeel ? s : { ...s, arabicTashkeel: '' };
	}

	// Reading define modal state (cleared on close and on advancing).
	let activeWord = $state<{
		arabic: string;
		transliterated: string;
		english: string;
		description: string;
		isLoading: boolean;
	} | null>(null);

	// Only the lesson scrolls while it's open: the path behind it stays put.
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
		if (onProgress) {
			onProgress(currentStepIndex);
			return;
		}
		if (!user?.id || !lesson.topicId) return;
		fetch('/api/user-preferences/last-content', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				last_content_type: 'lessons',
				last_content_id: progressTopicId,
				last_content_position: currentStepIndex,
				last_content_dialect: lesson.dialect
			})
		}).catch(() => {});
	}

	function goNext() {
		activeWord = null;
		if (currentStepIndex < totalSteps - 1) {
			currentStepIndex++;
			saveProgress();
		} else {
			showCongratulations = true;
			inFlow = inTodayFlow();
			hapticSuccess();
		}
	}

	function goBack() {
		activeWord = null;
		if (showCongratulations) {
			showCongratulations = false;
			return;
		}
		if (currentStepIndex > 0) {
			currentStepIndex--;
			saveProgress();
		}
	}

	async function markComplete() {
		if (!lesson.topicId || !lesson.dialect) return;
		try {
			const res = await fetch('/api/structured-lessons/complete', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ topicId: progressTopicId, dialect: lesson.dialect })
			});
			if (res.ok) {
				const data = await res.json().catch(() => null);
				if (data?.xpResult?.success) {
					userXp.set(data.xpResult.newTotalXp);
					if (data.xpResult.leveledUp) userLevel.set(data.xpResult.newLevel);
					const title = LEVEL_TIERS.find((t) => t.level === data.xpResult.newLevel)?.title;
					showXpToast(data.xpResult.xpAwarded, data.xpResult.leveledUp, data.xpResult.newLevel, title);
				}
			}
		} catch (e) {
			console.error('Failed to mark v2 lesson complete:', e);
		}
	}

	async function handleNext() {
		if (leaving || !onNext) return;
		leaving = true;
		trackEvent('lesson_next_clicked', { lesson_id: lesson.topicId, dialect: lesson.dialect });
		try {
			await markComplete();
			await onNext();
		} finally {
			leaving = false;
		}
	}

	async function handleTrial() {
		if (leaving) return;
		leaving = true;
		await markComplete();
		await goto(resolve('/paywall'));
	}

	async function handleFinish() {
		showCongratulations = false;
		await markComplete();
		if (onLessonComplete) {
			await onLessonComplete();
		} else {
			onClose();
		}
	}

	function toNested(s: SentenceItem) {
		return {
			arabic: { text: s.arabic },
			arabicTashkeel: showTashkeel && s.arabicTashkeel ? { text: s.arabicTashkeel } : undefined,
			english: { text: s.english },
			transliteration: { text: s.transliteration },
			wordAlignments: s.wordAlignments
		};
	}

	const noop = () => {};
</script>

<div
	class="overlay"
	role="dialog"
	aria-modal="true"
	style="--accent:{accent.accent}; --deep:{accent.deep};"
	use:fitVisualViewport
>
	<header class="bar">
		<button
			class="icon-btn"
			onclick={() => {
				if (!showCongratulations) trackEvent('lessons_lesson_closed', stepProps());
				saveProgress();
				onClose();
			}}
			aria-label="Close lesson"
		>
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
		</button>
		<div class="track"><div class="fill" style="width:{progress}%"></div></div>
		<div class="count">{currentStepIndex + 1}<span>/{totalSteps}</span></div>
	</header>

	<div class="toolbar">
		{#if currentStepIndex > 0 || showCongratulations}
			<button class="ghost back" onclick={goBack}>‹ Back</button>
		{/if}
		<div class="crumbs">
			{#if !isTutorLesson}<span class="level">{lesson.level}</span>{/if}
			{#if stepLabel && !showCongratulations}<span class="step-label">{stepLabel}</span>{/if}
			<span class="title">{lesson.title}</span>
		</div>
		<div class="spacer"></div>
		{#if grammarTopics.length}
			<button class="ghost" onclick={() => (grammarOpen = true)} aria-label="Grammar for this lesson">📖 Grammar</button>
		{/if}
		<div class="toggle-group" role="group" aria-label="Show translation lines">
			<button class="tog" class:on={showEnglish} onclick={() => (showEnglish = !showEnglish)}>EN</button>
			<button class="tog" class:on={showTransliteration} onclick={() => (showTransliteration = !showTransliteration)}>Aa</button>
			<button
				class="tog"
				class:on={showTashkeel}
				onclick={() => (showTashkeel = !showTashkeel)}
				aria-label="Show tashkeel"
				title="Tashkeel"
				dir="rtl">حَ</button>
		</div>
		{#if !showCongratulations && !guidedSteps.length}
			<button class="ghost skip" onclick={goNext}>Skip ›</button>
		{/if}
	</div>

	<main class="body">
		{#if welcome && !showCongratulations}
			<div class="welcome-slot">
				<WelcomeBanner title={welcome.title} detail={welcome.detail} onDismiss={() => onWelcomeDismiss?.()} />
			</div>
		{/if}
		{#if showCongratulations}
			<div class="done">
				{#if signatureWord}
					<SignatureWord
						arabic={(showTashkeel && signatureWord.arabicTashkeel) || signatureWord.arabic}
						transliteration={signatureWord.transliteration}
						english={signatureWord.english}
						caption="Your word from this lesson"
					/>
				{:else}
					<SignatureWord arabic="أحسنت" english="Well done" />
				{/if}
				<h2>Lesson complete</h2>
				{#if lesson.topicId.startsWith('alphabet-')}
					<p>You heard each new letter, spotted its shapes, and read, wrote and said a word with it.</p>
				{:else}
					<p>
						{isSpeaking
							? 'You heard every new word, said it out loud and used it in real conversations. That’s how speaking sticks.'
							: "You practiced every new word many times over — across reading, speaking, building and translating. That's how it sticks."}
					</p>
				{/if}
				{#if !inFlow && nextLesson && onNext}
					<button class="primary" disabled={leaving} onclick={handleNext}>Next: {nextLesson.title} →</button>
					<button class="ghost back-to-course" disabled={leaving} onclick={handleFinish}>Back to course</button>
				{:else if !inFlow && nextLocked}
					<button class="primary" disabled={leaving} onclick={handleTrial}>Start your free trial to keep going</button>
					<button class="ghost back-to-course" disabled={leaving} onclick={handleFinish}>Back to course</button>
				{:else}
					<button class="primary" onclick={handleFinish}>Finish &amp; continue</button>
				{/if}
				<TodayNext justFinished="lesson" beforeGo={markComplete} />
			</div>
		{:else if guidedSteps.length}
			<div class="step">
				<section class="card pad">
					<GuidedLesson
						steps={guidedSteps}
						current={currentStepIndex}
						topicId={lesson.topicId}
						{dialect}
						level={lesson.level}
						{showTransliteration}
						{showTashkeel}
						onStep={goNext}
						onDone={goNext}
					/>
				</section>
			</div>
		{:else}
			{#key currentStepIndex}
				<div class="step">
					{#if currentStep.type === 'content'}
						<section class="card pad">
							<div class="eyebrow">Learn</div>
							<h2 class="head">{currentStep.title}</h2>
							<p class="text">{currentStep.text}</p>
							{#if currentStep.examples?.length}
								<ul class="examples">
									{#each currentStep.examples as ex (ex.arabic)}
										<li>
											<div class="ex-main">
												<div class="ex-ar" dir="rtl">{(showTashkeel && ex.arabicTashkeel) || ex.arabic}</div>
												<div class="ex-tr">{ex.transliteration}</div>
												<div class="ex-en">{ex.english}</div>
											</div>
											<AudioButton text={ex.arabic} {dialect} />
										</li>
									{/each}
								</ul>
							{/if}
							<button class="primary" onclick={goNext}>Continue</button>
						</section>
					{:else if currentStep.type === 'vocab-intro'}
						<section class="card pad">
							<div class="eyebrow">New words</div>
							<h2 class="head">Learn these {currentStep.items.length}</h2>
							<div class="vocab-grid">
								{#each currentStep.items as v, i (v.arabic)}
									<div class="vocab" style="--i:{i}">
										<div class="v-top">
											<span class="v-ar" dir="rtl">{(showTashkeel && v.arabicTashkeel) || v.arabic}</span>
											<AudioButton text={v.arabic} {dialect} />
										</div>
										<div class="v-tr">{v.transliteration}</div>
										<div class="v-en">{v.english}{v.partOfSpeech ? ` · ${v.partOfSpeech}` : ''}</div>
									</div>
								{/each}
							</div>
							<button class="primary" onclick={goNext}>Continue</button>
						</section>
					{:else if currentStep.type === 'multiple-choice'}
						<section class="card pad">
							<LessonMcqStep
								mode="multiple-choice"
								prompt={currentStep.prompt}
								options={currentStep.options.map(tk)}
								correctIndex={currentStep.correctIndex}
								{dialect}
								{showTransliteration}
								onContinue={goNext}
								onResult={report(
									currentStep.prompt,
									currentStep.options[currentStep.correctIndex]?.arabic ?? '',
									currentStep.options[currentStep.correctIndex]?.arabic ?? ''
								)}
							/>
						</section>
					{:else if currentStep.type === 'translate'}
						<section class="card pad">
							<LessonMcqStep
								mode="translate"
								sentence={tk(currentStep.sentence)}
								options={currentStep.options.map(tk)}
								correctIndex={currentStep.correctIndex}
								{dialect}
								{showTransliteration}
								audioOnly={currentStep.audioOnly}
								onContinue={goNext}
								onResult={report(
									currentStep.sentence.arabic,
									currentStep.options[currentStep.correctIndex]?.english ?? '',
									currentStep.sentence.arabic
								)}
							/>
						</section>
					{:else if currentStep.type === 'typing' && lesson.writing}
						<section class="card pad">
							<div class="eyebrow">Write</div>
							<h2 class="head">
								{vocabGlosses.has(currentStep.sentence.english) ? 'Write it in Arabic' : 'Write the sentence in Arabic'}
							</h2>
							<LessonWriteStep
								sentence={tk(currentStep.sentence)}
								{dialect}
								onContinue={goNext}
								onResult={report(currentStep.sentence.english, currentStep.sentence.arabic, currentStep.sentence.arabic)}
							/>
						</section>
					{:else if currentStep.type === 'typing' || currentStep.type === 'reorder'}
						<section class="card pad">
							<div class="eyebrow">Build</div>
							<h2 class="head">Build the sentence in Arabic</h2>
							<LessonReorderStep
								sentence={tk(currentStep.sentence)}
								{dialect}
								onContinue={goNext}
								onResult={report(currentStep.sentence.english, currentStep.sentence.arabic, currentStep.sentence.arabic)}
							/>
						</section>
					{:else if currentStep.type === 'speaking' && isSpeaking}
						<section class="card pad">
							<div class="eyebrow">Speak</div>
							<h2 class="head">Say it out loud</h2>
							<p class="text">{currentStep.sentence.english}</p>
							<LessonSayLine
								target={tk(currentStep.sentence)}
								keyWords={currentStep.targetWords}
								vocab={lesson.vocab}
								{dialect}
								{showTransliteration}
								{showTashkeel}
								reveal
								onDone={goNext}
							/>
						</section>
					{:else if currentStep.type === 'respond'}
						<section class="card pad">
							<LessonRespondStep
								prompt={currentStep.prompt}
								reply={tk(currentStep.reply)}
								alternates={currentStep.alternates}
								keyWords={currentStep.keyWords}
								vocab={lesson.vocab}
								{dialect}
								{showTransliteration}
								{showTashkeel}
								onContinue={goNext}
							/>
						</section>
					{:else if currentStep.type === 'conversation'}
						<section class="card pad">
							<LessonConversationStep
								title={currentStep.title}
								roles={currentStep.roles}
								learnerRole={currentStep.learnerRole}
								lines={currentStep.lines}
								comprehension={currentStep.comprehension}
								vocab={lesson.vocab}
								{dialect}
								{showTransliteration}
								{showTashkeel}
								{showEnglish}
								onContinue={goNext}
							/>
						</section>
					{:else if currentStep.type === 'speaking'}
						<section class="card pad">
							<div class="eyebrow">Speak</div>
							<h2 class="head">Say it out loud</h2>
							<SpeakSentence sentence={tk(currentStep.sentence)} resetSentences={noop} {dialect} />
							<button class="primary" onclick={goNext}>Continue</button>
						</section>
					{:else if currentStep.type === 'reading'}
						<section class="card pad">
							<div class="eyebrow">Reading</div>
							<h2 class="head">{currentStep.title}</h2>
							<div class="reading">
								{#each currentStep.sentences as s, i (i)}
									<ArabicWordDisplay
										sentence={toNested(s)}
										setActiveWord={(w) => (activeWord = w)}
										{dialect}
										{showEnglish}
										{showTransliteration}
									/>
								{/each}
							</div>
							<button class="primary" onclick={goNext}>Continue</button>
						</section>
					{:else if currentStep.type === 'tutor-conversation'}
						<section class="card pad card-wide">
							<LessonTutorStep
								{dialect}
								level={lesson.level}
								situation={currentStep.situation}
								studentRole={currentStep.studentRole}
								otherRole={currentStep.otherRole}
								goalEnglish={currentStep.goalEnglish}
								targetWords={currentStep.targetWords}
								vocab={lesson.vocab}
								missions={currentStep.missions}
								onDone={goNext}
							/>
						</section>
					{:else if currentStep.type === 'letter-intro' || currentStep.type === 'letter-quiz'}
						<section class="card pad">
							<LessonLetterStep step={currentStep} {dialect} {showTashkeel} {showTransliteration} onContinue={goNext} />
						</section>
					{/if}
				</div>
			{/key}
		{/if}
	</main>
</div>

<LessonGrammarSheet
	topics={grammarTopics}
	dialect={lesson.dialect}
	open={grammarOpen}
	intro={grammarIntro}
	onClose={() => {
		grammarOpen = false;
		grammarIntro = false;
	}}
/>

{#if activeWord}
	<DefinitionModal
		activeWordObj={activeWord}
		isModalOpen={true}
		closeModal={() => (activeWord = null)}
		{dialect}
	/>
{/if}


<style>
	/* Same system as /speak and the lessons pages: tile cards with a solid
	   bottom edge, the dialect's --accent/--deep pair for identity, and a green
	   --go pair for the main action. Step components inherit these variables. */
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
		padding-bottom: env(safe-area-inset-bottom);
		background: var(--tile2);
		color: var(--text1);
		font-family: 'ReadexPro', system-ui, sans-serif;
	}

	/* Header */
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
		transition:
			color 0.18s ease,
			border-color 0.18s ease,
			transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.icon-btn:hover {
		color: var(--text1);
		border-color: var(--tile6);
		transform: translateY(-2px);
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
		color: var(--text1);
	}
	.count span {
		font-weight: 500;
		color: var(--text2);
	}

	/* Toolbar */
	.toolbar {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0 1.1rem 0.75rem;
	}
	.crumbs {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
	}
	.level {
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, var(--accent) 16%, var(--tile3));
		border-radius: 100px;
		padding: 0.18rem 0.6rem;
	}
	.step-label {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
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
	/* Segmented control, as on /speak */
	.toggle-group {
		display: inline-flex;
		gap: 0.2rem;
		padding: 0.2rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	.tog {
		padding: 0.2rem 0.65rem;
		border-radius: 100px;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition:
			background 0.15s ease,
			color 0.15s ease;
	}
	.tog.on {
		background: var(--accent);
		color: #fff;
	}
	/* Chip, as on /speak */
	.ghost {
		padding: 0.3rem 0.8rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
		transition:
			color 0.15s ease,
			border-color 0.15s ease,
			transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.ghost:hover {
		transform: translateY(-2px);
		border-color: var(--tile6);
		color: var(--text1);
	}

	/* Body + step entrance */
	.body {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.25rem 1.1rem 5rem;
	}
	.step {
		animation: stepIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	/* Same width as the lesson cards below it. */
	.welcome-slot {
		max-width: 760px;
		margin: 0 auto 1rem;
	}
	@keyframes stepIn {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	/* Card */
	.card {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		max-width: 760px;
		margin: 0 auto;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		box-shadow: 0 5px 0 var(--tile5);
	}
	.card.pad {
		padding: 1.75rem;
	}
	.card-wide {
		max-width: 1080px;
	}
	.eyebrow {
		align-self: flex-start;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, var(--accent) 16%, var(--tile3));
		border-radius: 100px;
		padding: 0.22rem 0.65rem;
	}
	.head {
		margin-top: -0.3rem;
		font-size: 1.4rem;
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: -0.02em;
		color: var(--text1);
	}
	.text {
		line-height: 1.7;
		white-space: pre-line;
		color: var(--text2);
	}

	/* Content examples */
	.examples {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		list-style: none;
	}
	.examples li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.9rem 1.1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
		transition: border-color 0.18s ease;
	}
	.examples li:hover {
		border-color: var(--accent);
	}
	.ex-ar {
		font-size: 1.55rem;
		line-height: 1.3;
		color: var(--text1);
	}
	.ex-tr {
		font-size: 0.9rem;
		color: var(--text2);
	}
	.ex-en {
		font-size: 0.88rem;
		color: var(--text2);
	}

	/* Vocab cards */
	.vocab-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 0.85rem;
	}
	.vocab {
		padding: 1.1rem;
		border-radius: 1.1rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
		box-shadow: 0 4px 0 var(--tile4);
		transition:
			transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
			border-color 0.2s ease,
			box-shadow 0.2s ease;
		animation: cardIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
		animation-delay: calc(var(--i, 0) * 60ms + 80ms);
	}
	.vocab:hover {
		transform: translateY(-3px);
		border-color: var(--accent);
		box-shadow: 0 6px 0 var(--deep);
	}
	@keyframes cardIn {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.97);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.v-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.3rem;
	}
	.v-ar {
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 1.25;
		color: var(--text1);
	}
	.v-tr {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--text1);
	}
	.v-en {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--text2);
	}

	/* Reading */
	.reading {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		padding: 1.25rem;
		border-radius: 1rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
	}

	/* Main action: the green press button from /speak */
	.primary {
		align-self: stretch;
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
			box-shadow 0.14s ease,
			filter 0.2s ease;
	}
	.primary:hover {
		filter: brightness(1.06);
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: 0 0 0 var(--go-deep);
	}

	button:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}

	/* Congratulations */
	.done {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
		max-width: 460px;
		margin: 3.5rem auto;
		text-align: center;
		animation: stepIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	.done h2 {
		font-size: 1.7rem;
		font-weight: 600;
		letter-spacing: -0.025em;
		color: var(--text1);
	}
	.done p {
		line-height: 1.6;
		color: var(--text2);
	}
	.done .primary {
		align-self: center;
		margin-top: 0.6rem;
		padding-inline: 2rem;
	}
	.done .back-to-course {
		align-self: center;
		min-height: 44px;
		padding-inline: 1.2rem;
		font-size: 0.88rem;
	}

	@media (max-width: 560px) {
		.vocab-grid {
			grid-template-columns: 1fr;
		}
		.card.pad {
			padding: 1.25rem;
		}
		.title {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.step,
		.vocab,
		.done {
			animation: none;
		}
		.fill,
		.primary,
		.icon-btn,
		.ghost,
		.vocab {
			transition: none;
		}
		.icon-btn:hover,
		.ghost:hover,
		.vocab:hover {
			transform: none;
		}
	}
</style>
