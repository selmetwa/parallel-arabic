<script lang="ts">
	import type { Dialect } from '$lib/types/index';
	import type { SentenceItem, VocabItem } from '$lib/schemas/lesson-v2-schema';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import MicButton from './MicButton.svelte';
	import { scoreBest, WORD_PASS_SCORE, type WordScore } from '$lib/utils/word-score';
	import { playArabic } from '$lib/helpers/play-arabic';
	import { trackEvent } from '$lib/analytics';

	/**
	 * Say one line out loud and get word-by-word feedback. Used for repeat
	 * (`reveal`: the line is shown), respond and conversation turns (the line is
	 * hidden behind a two-level hint: key words first, then the whole line).
	 */
	interface Props {
		target: SentenceItem;
		alternates?: string[];
		/** English glosses from the lesson vocab: the first-level hint. */
		keyWords?: string[];
		vocab: VocabItem[];
		dialect: Dialect;
		showTransliteration: boolean;
		showTashkeel: boolean;
		/** Show the line from the start (repeat) instead of behind the hint. */
		reveal?: boolean;
		/** After at least one attempt; `passed` when the best attempt was good enough. */
		onDone: (passed: boolean) => void;
		continueLabel?: string;
	}

	let {
		target,
		alternates = [],
		keyWords = [],
		vocab,
		dialect,
		showTransliteration,
		showTashkeel,
		reveal = false,
		onDone,
		continueLabel = 'Continue'
	}: Props = $props();

	let hintLevel = $state(0);
	let heard = $state('');
	let result = $state<(WordScore & { target: number }) | null>(null);
	let passed = $state(false);

	let shown = $derived(reveal || hintLevel >= 2 || passed);
	const norm = (s: string) => s.trim().toLowerCase();
	let hintWords = $derived(
		keyWords
			.map((g) => vocab.find((v) => norm(v.english) === norm(g)))
			.filter((v): v is VocabItem => Boolean(v))
	);

	// Word tokens to color: the display copy when it splits the same way as the answer key.
	let plainTokens = $derived(target.arabic.split(/\s+/).filter(Boolean));
	let displayTokens = $derived.by(() => {
		const tk = (target.arabicTashkeel || '').split(/\s+/).filter(Boolean);
		return tk.length === plainTokens.length ? tk : plainTokens;
	});
	let matchedMain = $derived(result !== null && result.target === 0);

	let missedWords = $derived.by(() => {
		if (!result || !matchedMain) return [];
		const aligned = target.wordAlignments.length === plainTokens.length;
		return result.missed.map((i) => ({
			arabic: displayTokens[i],
			english: aligned ? target.wordAlignments[i].english : ''
		}));
	});

	let attempts = 0;

	function onHeard(text: string) {
		heard = text;
		result = scoreBest([target.arabic, ...alternates], text, dialect);
		if (result.score >= WORD_PASS_SCORE) passed = true;
		attempts += 1;
		trackEvent('speaking_line_attempt', {
			dialect,
			score: result.score,
			passed: result.score >= WORD_PASS_SCORE,
			attempt: attempts,
			hint_level: reveal ? 'revealed' : hintLevel
		});
	}

	function nextHint() {
		hintLevel = hintWords.length && hintLevel === 0 ? 1 : 2;
		trackEvent('speaking_line_hint', { dialect, level: hintLevel });
	}

	function done() {
		trackEvent('speaking_line_done', { dialect, passed, attempts });
		onDone(passed);
	}

	function statusOf(i: number) {
		if (!result || !matchedMain) return '';
		return result.words[i]?.status ?? '';
	}
</script>

<div class="say">
	{#if shown}
		<div class="line">
			<p class="ar" dir="rtl">
				{#each displayTokens as tok, i (i)}<span class="tok {statusOf(i)}">{tok}</span>{/each}
			</p>
			{#if showTransliteration}<p class="tr">{target.transliteration}</p>{/if}
			<div class="line-audio"><AudioButton text={target.arabic} {dialect} /></div>
		</div>
	{:else if hintLevel === 1}
		<div class="chips" aria-label="Key words">
			{#each hintWords as w (w.arabic)}
				<button class="chip" onclick={() => playArabic(w.arabic, dialect).catch(() => {})}>
					<span class="chip-ar" dir="rtl">{(showTashkeel && w.arabicTashkeel) || w.arabic}</span>
					{#if showTransliteration}<span class="chip-tr">{w.transliteration}</span>{/if}
					<span class="chip-en">{w.english}</span>
				</button>
			{/each}
		</div>
	{/if}

	<MicButton {dialect} {onHeard} label={result ? 'Try again' : 'Tap to speak'} />

	{#if result}
		<div class="feedback" class:good={passed} role="status">
			{#if passed}
				<strong>{result.score >= 90 ? 'Excellent!' : 'Nice!'}</strong>
			{:else}
				<strong>Almost. Try again, or use a hint.</strong>
			{/if}
			{#if heard}<p class="heard">We heard: <span dir="rtl">{heard}</span></p>{/if}
			{#if missedWords.length && shown}
				<p class="missed">
					Missed:
					{#each missedWords as m, i (i)}<span class="miss"><span dir="rtl">{m.arabic}</span>{m.english ? ` (${m.english})` : ''}</span>{/each}
				</p>
			{/if}
		</div>
	{/if}

	<div class="actions">
		{#if !shown}
			<button class="hint" onclick={nextHint}>
				{hintLevel === 0 && hintWords.length ? 'Hint' : 'Show the whole line'}
			</button>
		{/if}
		{#if result}
			<button class="primary" onclick={done}>{continueLabel}</button>
		{/if}
	</div>
</div>

<style>
	.say {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 1rem;
	}
	.line {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		padding: 1rem 1.1rem;
		border-radius: 1rem;
		border: 2px solid var(--tile4);
		background: var(--tile2);
		text-align: center;
	}
	.ar {
		font-size: 1.7rem;
		line-height: 1.5;
		color: var(--text1);
	}
	.tok {
		margin-inline: 0.14em;
		border-radius: 0.35rem;
		transition: background 0.2s ease;
	}
	.tok.ok {
		color: #16a34a;
	}
	.tok.close {
		color: #ca8a04;
	}
	.tok.missed {
		color: #ef4444;
		text-decoration: underline wavy;
		text-underline-offset: 0.3em;
	}
	.tr {
		font-size: 0.95rem;
		color: var(--text2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
	}
	.chip {
		display: grid;
		justify-items: center;
		gap: 0.1rem;
		padding: 0.5rem 0.85rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		cursor: pointer;
	}
	.chip:hover {
		border-color: var(--accent);
	}
	.chip-ar {
		font-size: 1.25rem;
		color: var(--text1);
	}
	.chip-tr {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text1);
	}
	.chip-en {
		font-size: 0.75rem;
		color: var(--text2);
	}
	.feedback {
		display: grid;
		gap: 0.3rem;
		padding: 0.8rem 1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		text-align: center;
	}
	.feedback.good {
		border-color: #22c55e;
		background: color-mix(in srgb, #22c55e 10%, var(--tile2));
	}
	.heard,
	.missed {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.miss + .miss::before {
		content: ', ';
	}
	.actions {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.hint {
		align-self: center;
		padding: 0.45rem 1.1rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		cursor: pointer;
	}
	.hint:hover {
		color: var(--text1);
		border-color: var(--tile6);
	}
	.primary {
		padding: 0.95rem 1.2rem;
		border-radius: 1rem;
		font-size: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go, #22c55e);
		box-shadow: 0 4px 0 var(--go-deep, #15803d);
		cursor: pointer;
	}
	.primary:active {
		transform: translateY(4px);
		box-shadow: none;
	}
</style>
