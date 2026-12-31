<script lang="ts">
	import { page } from '$app/state';
	import LessonPath, { type PathStop } from '$lib/components/LessonPath.svelte';
	import LessonPlayerV2 from '$lib/components/LessonPlayerV2.svelte';
	import PaywallModal from '$lib/components/PaywallModal.svelte';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import { getDialectInfo, isDialect } from '$lib/constants/dialects';
	import { ALPHABET_LESSONS, alphabetLessonTitle, buildAlphabetLesson, glyphOf } from '$lib/data/alphabet/lessons';
	import type { GuidedScript } from '$lib/guided/types';
	import type { GeneratedLessonV2 } from '$lib/schemas/lesson-v2-schema';
	import type { Dialect } from '$lib/types/index';
	import { trackEvent } from '$lib/analytics';

	// Free users get the first lesson; the rest are for subscribers.
	const isSubscribed = $derived(Boolean(page.data?.isSubscribed));
	let showPaywall = $state(false);

	// Example words and sounds follow the learner's dialect.
	const dialect = $derived<Dialect>(isDialect(page.data.targetDialect) ? page.data.targetDialect : 'egyptian-arabic');
	const dialectName = $derived(getDialectInfo(dialect)?.shortName ?? '');
	const { accent, deep } = $derived(dialectAccent(dialect));

	// Finished lessons and where each was left, kept on this device per dialect.
	type Saved = { done: string[]; step: Record<string, number> };
	let saved = $state<Saved>({ done: [], step: {} });
	const storageKey = $derived(`alphabet-lessons:${dialect}`);

	// Runs once mounted (localStorage is browser-only) and again if the dialect changes.
	$effect(() => {
		try {
			saved = { done: [], step: {}, ...JSON.parse(localStorage.getItem(storageKey) ?? '{}') };
		} catch {
			saved = { done: [], step: {} };
		}
	});
	function persist() {
		localStorage.setItem(storageKey, JSON.stringify(saved));
	}

	const nextIndex = $derived(ALPHABET_LESSONS.findIndex((l) => !saved.done.includes(l.id)));
	const completedCount = $derived(ALPHABET_LESSONS.filter((l) => saved.done.includes(l.id)).length);
	const progressPct = $derived(Math.round((completedCount / ALPHABET_LESSONS.length) * 100));

	const stops = $derived<PathStop[]>(
		ALPHABET_LESSONS.map((l, i) => ({
			id: l.id,
			title: alphabetLessonTitle(l.keys),
			label: `Lesson ${i + 1}`,
			note: l.keys.map(glyphOf).join(' '),
			face: glyphOf(l.keys[0]),
			status: saved.done.includes(l.id)
				? 'completed'
				: i > 0 && !isSubscribed
					? 'locked'
					: i === nextIndex
						? 'active'
						: 'open'
		}))
	);

	let active = $state<{ index: number; lesson: GeneratedLessonV2 } | null>(null);

	// Lessons led by the voice tutor; a dialect without one keeps the tap-through lesson.
	const guided = import.meta.glob<GuidedScript>('../../lib/data/guided/*/alphabet-*.json', { import: 'default' });
	/** Where a lesson was left is counted in steps, and the two kinds have different ones. */
	const stepKey = (lesson: GeneratedLessonV2) => (lesson.steps[0].type === 'guided' ? `${lesson.topicId}:guided` : lesson.topicId);

	async function open(index: number) {
		if (index > 0 && !isSubscribed) {
			showPaywall = true;
			return;
		}
		const lesson = buildAlphabetLesson(index, dialect);
		const script = await guided[`../../lib/data/guided/${dialect}/${lesson.topicId}.json`]?.();
		active = { index, lesson: script ? { ...lesson, steps: script.steps } : lesson };
	}

	function complete() {
		if (!active) return;
		const id = ALPHABET_LESSONS[active.index].id;
		trackEvent('lessons_lesson_completed', { lesson_id: id, dialect });
		saved.done = [...new Set([...saved.done, id])];
		delete saved.step[stepKey(active.lesson)];
		persist();
		active = null;
	}
</script>

{#if active}
	{@const key = stepKey(active.lesson)}
	<LessonPlayerV2
		lesson={active.lesson}
		user={page.data.user}
		initialStep={saved.step[key] ?? 0}
		onProgress={(step) => {
			saved.step[key] = step;
			persist();
		}}
		onClose={() => (active = null)}
		onLessonComplete={complete}
	/>
{/if}

<PaywallModal source="alphabet" isOpen={showPaywall} handleCloseModal={() => (showPaywall = false)} />

<section class="page" style="--accent:{accent}; --deep:{deep};">
	<div class="inner">
		<header class="hero rise">
			<span class="glyph" dir="rtl" aria-hidden="true">أ ب ت</span>
			<h1>The Arabic alphabet</h1>
			<p>Six short lessons. Hear each letter, spot its shapes, then read, write and say a {dialectName} word with it.</p>
			<div class="meter">
				<div class="meter-row">
					<span>{completedCount} of {ALPHABET_LESSONS.length} lessons</span>
					<span class="meter-pct">{progressPct}%</span>
				</div>
				<div class="meter-track">
					<div class="meter-fill" style="width: {progressPct}%"></div>
				</div>
			</div>
		</header>

		<LessonPath {stops} onSelect={open} goalIcon="✍️" goalLabel="All 28 letters" />
	</div>
</section>

<style>
	.page {
		min-height: 100vh;
		overflow-x: hidden;
		padding: 1.5rem 1.25rem 6rem;
	}
	.inner {
		max-width: 42rem;
		margin: 0 auto;
	}

	/* Header, as on the lessons path */
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2rem;
		text-align: center;
	}
	.glyph {
		font-size: 1.6rem;
		font-weight: 600;
		line-height: 1.2;
		color: var(--accent);
	}
	.hero h1 {
		margin-top: 0.3rem;
		font-size: clamp(2.2rem, 6.5vw, 3.2rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.035em;
		color: var(--text1);
	}
	.hero p {
		max-width: 28rem;
		margin-top: 0.5rem;
		font-size: 0.95rem;
		color: var(--text2);
	}
	.meter {
		width: 100%;
		max-width: 20rem;
		margin-top: 1.5rem;
	}
	.meter-row {
		display: flex;
		justify-content: space-between;
		margin-bottom: 0.45rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--text2);
	}
	.meter-pct {
		color: var(--text1);
	}
	.meter-track {
		height: 0.65rem;
		overflow: hidden;
		border-radius: 100px;
		background: var(--tile4);
	}
	.meter-fill {
		height: 100%;
		border-radius: 100px;
		background: var(--accent);
		transition: width 0.7s ease-out;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(18px) scale(0.92);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	.rise {
		animation: rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
	}
	@media (prefers-reduced-motion: reduce) {
		.rise {
			animation: none;
		}
	}
</style>
