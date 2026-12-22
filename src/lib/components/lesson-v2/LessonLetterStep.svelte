<script lang="ts">
	import { onMount } from 'svelte';
	import { type Dialect } from '$lib/types/index';
	import type { LessonStepV2 } from '$lib/schemas/lesson-v2-schema';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { hapticSelect, hapticTap } from '$lib/helpers/haptics';

	type LetterStep = Extract<LessonStepV2, { type: 'letter-intro' | 'letter-quiz' }>;

	interface Props {
		step: LetterStep;
		dialect: Dialect;
		showTashkeel: boolean;
		showTransliteration: boolean;
		onContinue: () => void;
	}

	let { step, dialect, showTashkeel, showTransliteration, onContinue }: Props = $props();

	const dialectName = $derived(getDialectInfo(dialect)?.shortName ?? 'your dialect');

	function play(key: string) {
		new Audio(`/letters/audios/${key}.mp3`).play().catch(() => {});
	}

	// A listening question plays its letter straight away (the Continue tap counts as the gesture).
	onMount(() => {
		if (step.type === 'letter-quiz' && step.mode === 'listen') play(step.key);
	});

	let selected = $state<number | null>(null);
	let checked = $state(false);
	const right = $derived(step.type === 'letter-quiz' && checked && selected === step.correctIndex);

	function check() {
		if (selected === null || step.type !== 'letter-quiz') return;
		checked = true;
		if (selected === step.correctIndex) hapticTap();
		// Hearing the right letter again after answering helps it stick.
		play(step.key);
	}
</script>

{#if step.type === 'letter-intro'}
	{@const l = step.letter}
	<div class="letter">
		<div class="eyebrow">New letter</div>
		<button class="tile" onclick={() => play(l.key)} aria-label="Hear {l.name}">
			<span class="glyph">{l.glyph}</span>
			<span class="hint">Tap to hear it</span>
		</button>
		<h2 class="name">{l.name}</h2>
		<p class="sound">Sound: <strong>{l.sound}</strong></p>
		{#if l.dialectSound}
			<p class="sound dialect">In {dialectName}: <strong>{l.dialectSound}</strong></p>
		{/if}

		{#if l.forms.length}
			<div class="forms" dir="rtl">
				{#each l.forms as f (f.label)}
					<div class="form">
						<span class="form-glyph">{f.glyph}</span>
						<span class="form-label" dir="ltr">{f.label}</span>
					</div>
				{/each}
			</div>
		{/if}
		<p class="note">{l.note}</p>

		<div class="example">
			<div class="ex-main">
				<div class="ex-ar" dir="rtl">{(showTashkeel && l.example.arabicTashkeel) || l.example.arabic}</div>
				{#if showTransliteration}<div class="ex-tr">{l.example.transliteration}</div>{/if}
				<div class="ex-en">{l.example.english}</div>
			</div>
			<AudioButton text={l.example.arabic} {dialect} />
		</div>

		<button class="primary" onclick={onContinue}>Continue</button>
	</div>
{:else}
	<div class="letter">
		<div class="eyebrow">{step.mode === 'listen' ? 'Listen' : 'Shapes'}</div>
		{#if step.mode === 'listen'}
			<h2 class="ask">Which letter do you hear?</h2>
			<button class="play" onclick={() => play(step.key)} aria-label="Play the letter again">
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02z" /></svg>
			</button>
		{:else}
			<h2 class="ask">Which letter is this?</h2>
			<div class="shown" dir="rtl">{step.shown}</div>
			<p class="sub">It's one letter, in the shape it takes inside a word.</p>
		{/if}

		<div class="choices">
			{#each step.options as o, i (o.key)}
				<button
					class="choice"
					class:selected={selected === i}
					class:correct={checked && i === step.correctIndex}
					class:wrong={checked && selected === i && i !== step.correctIndex}
					disabled={checked}
					onclick={() => {
						if (selected !== i) hapticSelect();
						selected = i;
					}}
				>
					{o.glyph}
				</button>
			{/each}
		</div>

		{#if checked}
			<p class="feedback {right ? 'good' : 'bad'}">
				{right ? '✓ Correct!' : '✕ Not quite. The right letter is highlighted.'}
			</p>
			<button class="primary" onclick={onContinue}>Continue</button>
		{:else}
			<button class="primary" disabled={selected === null} onclick={check}>Check</button>
		{/if}
	</div>
{/if}

<style>
	/* --accent/--deep and --go/--go-deep come from LessonPlayerV2. */
	.letter {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
		text-align: center;
	}
	.eyebrow {
		align-self: flex-start;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text1);
		background: color-mix(in srgb, var(--accent, var(--brand)) 16%, var(--tile3));
		border-radius: 100px;
		padding: 0.22rem 0.65rem;
	}
	.tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 11rem;
		height: 11rem;
		border-radius: 1.75rem;
		border: 2px solid var(--accent, var(--brand));
		background: color-mix(in srgb, var(--accent, var(--brand)) 12%, var(--tile2));
		box-shadow: 0 5px 0 var(--deep, var(--tile6));
		cursor: pointer;
		transition: transform 0.14s ease, box-shadow 0.14s ease;
	}
	.tile:active {
		transform: translateY(4px);
		box-shadow: 0 1px 0 var(--deep, var(--tile6));
	}
	.glyph {
		font-size: 6rem;
		line-height: 1.1;
		color: var(--text1);
	}
	.hint {
		font-size: 0.75rem;
		color: var(--text2);
	}
	.name {
		font-size: 1.6rem;
		font-weight: 700;
		color: var(--text1);
	}
	.sound {
		color: var(--text2);
		margin-top: -0.5rem;
	}
	.sound strong {
		color: var(--text1);
	}
	.sound.dialect {
		margin-top: -0.7rem;
	}
	.forms {
		display: flex;
		gap: 0.6rem;
	}
	.form {
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 4.2rem;
		padding: 0.5rem 0.6rem;
		border-radius: 0.9rem;
		border: 1px solid var(--tile5);
		background: var(--tile2);
	}
	.form-glyph {
		font-size: 2.2rem;
		line-height: 1.3;
		color: var(--text1);
	}
	.form-label {
		font-size: 0.7rem;
		font-weight: 600;
		color: var(--text2);
	}
	.note {
		max-width: 28rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.example {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		align-self: stretch;
		padding: 0.8rem 1rem;
		border-radius: 1rem;
		border: 1px solid var(--tile5);
		background: var(--tile2);
		text-align: left;
	}
	.ex-ar {
		font-size: 1.6rem;
		line-height: 1.3;
		color: var(--text1);
	}
	.ex-tr {
		font-weight: 600;
		color: var(--text2);
	}
	.ex-en {
		font-size: 0.9rem;
		color: var(--text2);
	}
	.ask {
		font-size: 1.3rem;
		font-weight: 600;
		color: var(--text1);
	}
	.play {
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		border-radius: 50%;
		color: #fff;
		background: var(--accent, var(--brand));
		box-shadow: 0 4px 0 var(--deep, var(--tile6));
		cursor: pointer;
	}
	.play svg {
		width: 2.2rem;
		height: 2.2rem;
	}
	.play:active {
		transform: translateY(3px);
		box-shadow: 0 1px 0 var(--deep, var(--tile6));
	}
	.shown {
		font-size: 5.5rem;
		line-height: 1.2;
		color: var(--text1);
	}
	.sub {
		margin-top: -0.6rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 0.7rem;
		align-self: stretch;
	}
	.choice {
		padding: 0.6rem;
		font-size: 2.6rem;
		line-height: 1.3;
		color: var(--text1);
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		box-shadow: 0 3px 0 var(--tile5);
		cursor: pointer;
	}
	.choice:not(:disabled):hover {
		border-color: var(--accent, var(--brand));
	}
	.choice:disabled {
		cursor: default;
	}
	.choice.selected {
		border-color: var(--accent, var(--brand));
		background: color-mix(in srgb, var(--accent, var(--brand)) 12%, var(--tile2));
		box-shadow: 0 3px 0 var(--deep, var(--tile6));
	}
	.choice.correct {
		border-color: #2e9e5b;
		background: color-mix(in srgb, #2e9e5b 14%, var(--tile2));
		box-shadow: 0 3px 0 #1f7a44;
	}
	.choice.wrong {
		border-color: #d65745;
		background: color-mix(in srgb, #d65745 14%, var(--tile2));
		box-shadow: 0 3px 0 #a8402f;
	}
	.tile:focus-visible,
	.play:focus-visible,
	.choice:focus-visible,
	.primary:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
	.feedback {
		font-weight: 600;
	}
	.feedback.good {
		color: #2e9e5b;
	}
	.feedback.bad {
		color: #d65745;
	}
	.primary {
		align-self: stretch;
		padding: 0.95rem 1.2rem;
		border-radius: 1rem;
		font-size: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go, #22c55e);
		box-shadow: 0 4px 0 var(--go-deep, #15803d);
		cursor: pointer;
	}
	.primary:not(:disabled):active {
		transform: translateY(4px);
		box-shadow: 0 0 0 var(--go-deep, #15803d);
	}
	.primary:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	@media (prefers-reduced-motion: reduce) {
		.tile,
		.play,
		.primary {
			transition: none;
		}
	}
</style>
