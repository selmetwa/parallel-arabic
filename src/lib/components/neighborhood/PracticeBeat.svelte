<script lang="ts">
	import { onMount } from 'svelte';
	import { trackEvent } from '$lib/analytics';
	import { tashkeel } from '$lib/stores/tashkeel.svelte';
	import ArabicWordDisplay from '$lib/components/dialect-shared/story/components/ArabicWordDisplay.svelte';
	import DefinitionModal from '$lib/components/dialect-shared/sentences/DefinitionModal.svelte';
	import LessonConversationStep from '$lib/components/lesson-v2/LessonConversationStep.svelte';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import { CAST } from '$lib/neighborhood/cast';
	import type { Gender } from '$lib/neighborhood/chapters';
	import { NEIGHBORHOOD_DIALECT } from '$lib/neighborhood/limits';
	import { lineFor, loadUnit, type UnitContent } from '$lib/neighborhood/story-content';
	import type { Beat, Chapter, ScriptedScene as Scripted } from '$lib/neighborhood/story/types';
	import type { SentenceItem } from '$lib/schemas/lesson-v2-schema';
	import Panel from './Panel.svelte';
	import ScriptedScene from './ScriptedScene.svelte';

	interface Props {
		chapter: Chapter;
		beat: Extract<Beat, { kind: 'practice' }>;
		gender: Gender;
		onDone: () => void;
		onLeave: () => void;
	}

	let { chapter, beat, gender, onDone, onLeave }: Props = $props();

	const dialect = NEIGHBORHOOD_DIALECT;
	const accent = dialectAccent(dialect);

	let content = $state<UnitContent | null>(null);
	let failed = $state(false);
	/** Which conversation or passage; one after another, then done. */
	let index = $state(0);
	let showTransliteration = $state(true);
	let showEnglish = $state(false);
	let checked = $state<number[]>([]);
	let picked = $state<Record<number, number>>({});
	let activeWord = $state<{
		arabic: string;
		transliterated: string;
		english: string;
		description: string;
		isLoading: boolean;
	} | null>(null);

	const character = $derived(CAST[beat.characterId]);
	const showTashkeel = $derived(tashkeel.show);
	/** The exchanges, as a scene the scripted player can run. */
	const scene = $derived<Scripted | null>(
		content?.exchanges
			? {
					mode: 'scripted',
					characterId: beat.characterId,
					place: beat.place === 'phone' ? 'street' : beat.place,
					brief: beat.brief,
					script: content.exchanges
				}
			: null
	);
	const conversation = $derived(content?.conversations[index]);
	const reading = $derived(content?.readings[index]);

	onMount(() => {
		loadUnit(beat.unit)
			.then((c) => (content = c))
			.catch(() => (failed = true));
	});

	function finish() {
		trackEvent('neighborhood_beat_done', { chapter: chapter.id, unit: beat.unit, kind: beat.mode });
		onDone();
	}

	function nextItem(total: number) {
		activeWord = null;
		checked = [];
		picked = {};
		if (index + 1 < total) index++;
		else finish();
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
</script>

{#if failed}
	<Panel title={character.name} subtitle={beat.brief}>
		<p>That didn't load. Check your connection and try again.</p>
		<button type="button" class="nb-primary" onclick={onLeave}>Back</button>
	</Panel>
{:else if !content}
	<Panel title={character.name} subtitle={beat.brief}>
		<p>…</p>
	</Panel>
{:else if beat.mode === 'exchanges' && scene}
	<ScriptedScene {chapter} {scene} tts {gender} onDone={finish} {onLeave} />
{:else}
	<Panel
		title={character.name}
		titleArabic={character.nameArabic}
		subtitle={beat.mode === 'conversation'
			? `Listen in, then play your part (${index + 1} of ${content.conversations.length})`
			: `Read it together (${index + 1} of ${content.readings.length})`}
	>
		{#snippet actions()}
			<button
				type="button"
				class="nb-btn"
				class:on={showTransliteration}
				aria-pressed={showTransliteration}
				onclick={() => (showTransliteration = !showTransliteration)}>Aa</button
			>
			<button type="button" class="nb-btn" class:on={showEnglish} aria-pressed={showEnglish} onclick={() => (showEnglish = !showEnglish)}
				>EN</button
			>
			<button type="button" class="nb-btn" onclick={onLeave}>Later</button>
		{/snippet}

		<div class="notebook" style="--accent:{accent.accent}; --deep:{accent.deep};">
			{#if beat.mode === 'conversation' && conversation}
				{#key index}
					<LessonConversationStep
						title={conversation.title}
						roles={conversation.roles}
						learnerRole={conversation.learnerRole}
						lines={conversation.lines.map((l) => lineFor(l, gender))}
						comprehension={conversation.comprehension}
						vocab={content.vocab}
						{dialect}
						{showTransliteration}
						{showTashkeel}
						{showEnglish}
						onContinue={() => nextItem(content!.conversations.length)}
					/>
				{/key}
			{:else if reading}
				<h3 class="head">{reading.title}</h3>
				<p class="nb-note">{character.name} hands you this. Tap any word for its meaning.</p>
				<div class="reading">
					{#each reading.sentences as s, i (i)}
						<ArabicWordDisplay
							sentence={toNested(s)}
							setActiveWord={(w) => (activeWord = w)}
							{dialect}
							{showEnglish}
							{showTransliteration}
						/>
					{/each}
				</div>
				{#each reading.checks as check, c (c)}
					<div class="check">
						<p>What does this mean?</p>
						<p class="ar" dir="rtl" lang="ar">
							{(showTashkeel && reading.sentences[check.sentence].arabicTashkeel) || reading.sentences[check.sentence].arabic}
						</p>
						<div class="options">
							{#each check.options as option, o (o)}
								<button
									type="button"
									class="option"
									class:right={picked[c] !== undefined && o === check.correctIndex}
									class:wrong={picked[c] === o && o !== check.correctIndex}
									disabled={checked.includes(c)}
									onclick={() => {
										picked[c] = o;
										if (o === check.correctIndex) checked.push(c);
									}}>{option}</button
								>
							{/each}
						</div>
					</div>
				{/each}
				<button
					type="button"
					class="nb-primary"
					disabled={checked.length < reading.checks.length}
					onclick={() => nextItem(content!.readings.length)}>Continue</button
				>
			{/if}
		</div>
	</Panel>
{/if}

{#if activeWord}
	<DefinitionModal activeWordObj={activeWord} isModalOpen={true} closeModal={() => (activeWord = null)} {dialect} />
{/if}

<style>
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
	.head {
		font-size: 1.1rem;
		font-weight: 700;
	}
	.reading {
		display: grid;
		gap: 0.5rem;
	}
	.check {
		display: grid;
		gap: 0.4rem;
		padding: 0.75rem;
		background: var(--tile3);
		border-radius: 6px;
	}
	.ar {
		font-size: 1.3rem;
	}
	.options {
		display: grid;
		gap: 0.35rem;
	}
	.option {
		padding: 0.5rem 0.75rem;
		text-align: left;
		color: var(--text1);
		background: var(--tile2);
		border: 2px solid var(--tile5);
		border-radius: 6px;
	}
	.option.right {
		border-color: #22c55e;
	}
	.option.wrong {
		border-color: #ef4444;
	}
</style>
