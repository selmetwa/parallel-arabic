<script lang="ts">
	import { onMount } from 'svelte';
	import type { Dialect } from '$lib/types/index';
	import type { SentenceItem, VocabItem } from '$lib/schemas/lesson-v2-schema';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import LessonSayLine from './LessonSayLine.svelte';
	import { playArabic, stopArabic } from '$lib/helpers/play-arabic';

	/** Someone says a line; the learner answers out loud. */
	interface Props {
		prompt: SentenceItem;
		reply: SentenceItem;
		alternates: string[];
		keyWords: string[];
		vocab: VocabItem[];
		dialect: Dialect;
		showTransliteration: boolean;
		showTashkeel: boolean;
		onContinue: () => void;
	}

	let { prompt, reply, alternates, keyWords, vocab, dialect, showTransliteration, showTashkeel, onContinue }: Props =
		$props();

	let showMeaning = $state(false);

	onMount(() => {
		playArabic(prompt.arabic, dialect).catch(() => {});
		return stopArabic;
	});
</script>

<div class="respond">
	<div class="eyebrow">Respond</div>
	<h2 class="head">Answer out loud</h2>

	<div class="prompt">
		<div class="prompt-main">
			<span class="ar" dir="rtl">{(showTashkeel && prompt.arabicTashkeel) || prompt.arabic}</span>
			{#if showTransliteration}<span class="tr">{prompt.transliteration}</span>{/if}
			{#if showMeaning}
				<span class="en">{prompt.english}</span>
			{:else}
				<button class="meaning" onclick={() => (showMeaning = true)}>What does it mean?</button>
			{/if}
		</div>
		<AudioButton text={prompt.arabic} {dialect} />
	</div>

	<p class="say-this">Say: <strong>{reply.english}</strong></p>

	<LessonSayLine
		target={reply}
		{alternates}
		{keyWords}
		{vocab}
		{dialect}
		{showTransliteration}
		{showTashkeel}
		onDone={onContinue}
	/>
</div>

<style>
	.respond {
		display: flex;
		flex-direction: column;
		gap: 1rem;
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
		color: var(--text1);
	}
	.prompt {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.9rem 1.1rem;
		border-radius: 1rem 1rem 1rem 0.3rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
	}
	.prompt-main {
		display: grid;
		gap: 0.2rem;
	}
	.ar {
		font-size: 1.5rem;
		line-height: 1.45;
		color: var(--text1);
	}
	.tr,
	.en {
		font-size: 0.88rem;
		color: var(--text2);
	}
	.en {
		font-style: italic;
	}
	.meaning {
		justify-self: start;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		background: none;
		cursor: pointer;
	}
	.say-this {
		text-align: center;
		color: var(--text1);
	}
</style>
