<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import { tashkeel } from '$lib/stores/tashkeel.svelte';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import LessonGrammarSheet from '$lib/components/grammar/LessonGrammarSheet.svelte';
	import LessonMcqStep from '$lib/components/lesson-v2/LessonMcqStep.svelte';
	import LessonReorderStep from '$lib/components/lesson-v2/LessonReorderStep.svelte';
	import SpeakSentence from '$lib/components/dialect-shared/speak/SpeakSentence.svelte';
	import { grammarForLesson } from '$lib/data/grammar/lesson-notes';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import { loadUnit, type UnitContent } from '$lib/neighborhood/story-content';
	import type { LessonStepV2 } from '$lib/schemas/lesson-v2-schema';
	import Panel from './Panel.svelte';

	interface Props {
		unit: string;
		part: number;
		title: string;
		onDone: () => void;
		onLeave: () => void;
	}

	let { unit, part, title, onDone, onLeave }: Props = $props();

	const dialect = NEIGHBORHOOD_DIALECT;
	const grammar = untrack(() => grammarForLesson(unit, dialect));
	const accent = dialectAccent(dialect);

	let content = $state<UnitContent | null>(null);
	let failed = $state(false);
	let index = $state(0);
	let showTransliteration = $state(true);
	let grammarOpen = $state(false);

	const steps = $derived<LessonStepV2[]>(content?.lessons[part] ?? []);
	const step = $derived(steps[index]);
	const showTashkeel = $derived(tashkeel.show);

	onMount(() => {
		loadUnit(unit)
			.then((c) => (content = c))
			.catch(() => (failed = true));
	});

	function next() {
		if (index + 1 < steps.length) index++;
		else {
			trackEvent('neighborhood_beat_done', { unit, kind: 'lesson', part });
			onDone();
		}
	}

	function tk<T extends { arabicTashkeel?: string }>(s: T): T {
		return showTashkeel ? s : { ...s, arabicTashkeel: '' };
	}
</script>

<Panel {title} subtitle={content ? `Step ${Math.min(index + 1, steps.length)} of ${steps.length}` : 'Your notebook'}>
	{#snippet actions()}
		{#if grammar.length}
			<button type="button" class="nb-btn" onclick={() => (grammarOpen = true)}>Grammar</button>
		{/if}
		<button
			type="button"
			class="nb-btn"
			class:on={showTransliteration}
			aria-pressed={showTransliteration}
			onclick={() => (showTransliteration = !showTransliteration)}>Aa</button
		>
		<button type="button" class="nb-btn" onclick={onLeave}>Later</button>
	{/snippet}

	<div class="progress" aria-hidden="true"><span style="width: {steps.length ? (index / steps.length) * 100 : 0}%"></span></div>

	<!-- The lesson's own steps, on a page of the notebook. -->
	<div class="notebook" style="--accent:{accent.accent}; --deep:{accent.deep};">
		{#if failed}
			<p>The notebook didn't open. Check your connection and try again.</p>
		{:else if !step}
			<p>Opening your notebook…</p>
		{:else}
			{#key index}
				{#if step.type === 'vocab-intro'}
					<p class="eyebrow">New words</p>
					<div class="vocab">
						{#each step.items as v (v.arabic)}
							<div class="word">
								<span class="ar" dir="rtl" lang="ar">{(showTashkeel && v.arabicTashkeel) || v.arabic}</span>
								<AudioButton text={v.arabic} {dialect} />
								<span class="tr">{v.transliteration}</span>
								<span class="en">{v.english}</span>
							</div>
						{/each}
					</div>
					<button type="button" class="nb-primary" onclick={next}>Continue</button>
				{:else if step.type === 'multiple-choice'}
					<LessonMcqStep
						mode="multiple-choice"
						prompt={step.prompt}
						options={step.options.map(tk)}
						correctIndex={step.correctIndex}
						{dialect}
						{showTransliteration}
						onContinue={next}
					/>
				{:else if step.type === 'translate'}
					<LessonMcqStep
						mode="translate"
						sentence={tk(step.sentence)}
						options={step.options.map(tk)}
						correctIndex={step.correctIndex}
						{dialect}
						{showTransliteration}
						audioOnly={step.audioOnly}
						onContinue={next}
					/>
				{:else if step.type === 'reorder'}
					<p class="eyebrow">Build</p>
					<LessonReorderStep sentence={tk(step.sentence)} {dialect} onContinue={next} />
				{:else if step.type === 'speaking'}
					<p class="eyebrow">Say it out loud</p>
					<SpeakSentence sentence={tk(step.sentence)} resetSentences={() => {}} {dialect} />
					<button type="button" class="nb-primary" onclick={next}>Continue</button>
				{:else}
					<button type="button" class="nb-primary" onclick={next}>Continue</button>
				{/if}
			{/key}
		{/if}
	</div>

	<p class="nb-note">
		From the course: <a href="{resolve('/lessons/structured/[dialect]', { dialect })}?lessonId={unit}">open the full lesson</a>
	</p>
</Panel>

<LessonGrammarSheet topics={grammar} {dialect} open={grammarOpen} onClose={() => (grammarOpen = false)} />

<style>
	.progress {
		height: 6px;
		background: #1a1410;
		border-radius: 3px;
		overflow: hidden;
	}
	.progress span {
		display: block;
		height: 100%;
		background: #e6b53c;
		transition: width 0.2s;
	}
	.notebook {
		--go: #22c55e;
		--go-deep: #15803d;
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
		color: var(--text1);
		background: var(--tile1);
		border-radius: 6px;
		overflow-y: auto;
	}
	.eyebrow {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		opacity: 0.7;
	}
	.vocab {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.5rem;
	}
	.word {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.1rem 0.5rem;
		padding: 0.5rem 0.65rem;
		background: var(--tile3);
		border-radius: 6px;
	}
	.ar {
		font-size: 1.4rem;
	}
	.tr,
	.en {
		grid-column: 1 / -1;
		font-size: 0.85rem;
		opacity: 0.8;
	}
	a {
		text-decoration: underline;
	}
</style>
