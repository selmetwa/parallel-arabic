<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { onMount } from 'svelte';
	import GuidedLesson from '$lib/components/lesson-v2/GuidedLesson.svelte';
	import { onboardingStep } from '$lib/guided/onboarding';
	import type { GuidedStep } from '$lib/guided/types';
	import { awardFirstWin } from '$lib/helpers/first-win';
	import { hapticSuccess } from '$lib/helpers/haptics';
	import { requestAppReview } from '$lib/helpers/request-app-review';
	import { trackEvent } from '$lib/analytics';
	import type { CefrLevel } from '$lib/constants/cefr-levels';
	import type { Dialect } from '$lib/types';

	/**
	 * Onboarding's practice step for dialects with voice-led lessons: a minute of
	 * a real one. Sends the same events as OnboardingConversation, with the
	 * scenario "guided", so the two can be compared.
	 */
	interface Props {
		dialect: Dialect;
		level: CefrLevel;
		/** `completed` is false when they skipped. */
		onFinish: (completed: boolean) => void;
	}
	let { dialect, level, onFinish }: Props = $props();

	let step = $state.raw<GuidedStep | null>(null);
	let mode = $state<'speak' | 'listen'>('speak');
	let finished = $state(false);
	let xpAwarded = $state(0);

	const event = (name: string, extra: Record<string, unknown> = {}) =>
		trackEvent(`onboarding_conversation_${name}`, { dialect, scenario: 'guided', level, ...extra });

	onMount(async () => {
		event('started');
		step = await onboardingStep(dialect, level).catch(() => null);
		// Couldn't load it: move on rather than strand them here.
		if (!step) onFinish(false);
	});

	function choose(next: 'speak' | 'listen', begin: (o: { listen: boolean }) => void) {
		mode = next;
		event('mode_chosen', { mode });
		begin({ listen: next === 'listen' });
	}

	function skip() {
		event('skipped');
		onFinish(false);
	}

	async function finish() {
		event('finished', { mode });
		finished = true;
		hapticSuccess();
		// They just spoke their first Arabic: the best moment to ask for a rating.
		requestAppReview();
		xpAwarded = await awardFirstWin();
	}
</script>

<div class="wrap" in:fly={{ y: 20, duration: 400, easing: cubicOut }}>
	{#if finished}
		<div class="center" in:fade={{ duration: 300 }}>
			<span class="party" aria-hidden="true">🎉</span>
			<h2 class="title">
				{mode === 'speak' ? 'You just spoke Arabic!' : 'That was your first voice-led lesson!'}
			</h2>
			<p class="sub">Every speaking lesson works like this. Your tutor leads, and you talk.</p>
			<div class="pills">
				{#if xpAwarded}
					<span class="pill" in:fly={{ y: 8, duration: 300 }}>+{xpAwarded} XP</span>
					<span class="pill" in:fly={{ y: 8, duration: 300, delay: 120 }}>🔥 Streak started</span>
				{/if}
			</div>
			<button type="button" class="primary" onclick={() => onFinish(true)}>Continue</button>
		</div>
	{:else if step}
		<GuidedLesson
			steps={[step]}
			current={0}
			topicId="onboarding-{level}"
			{dialect}
			{level}
			showTransliteration
			showTashkeel
			maxTries={1}
			onStep={() => {}}
			onDone={finish}
		>
			{#snippet intro({ start, starting, error })}
				<div class="center">
					<h2 class="title">Meet your tutor</h2>
					<p class="sub">
						A one-minute lesson, led by voice. Listen, and answer out loud when it’s your turn.
					</p>
					<button type="button" class="primary" disabled={starting} onclick={() => choose('speak', start)}>
						{starting ? 'Starting…' : 'Start talking'}
					</button>
					{#if error}<p class="error" role="alert">{error}</p>{/if}
					<button type="button" class="quiet" disabled={starting} onclick={() => choose('listen', start)}>
						Can’t talk right now? Just listen
					</button>
				</div>
			{/snippet}
		</GuidedLesson>
		<button type="button" class="skip" onclick={skip}>Skip this step</button>
	{/if}
</div>

<style>
	.wrap {
		/* GuidedLesson takes its colours from its parent. */
		--accent: var(--brand);
		--go: #22c55e;
		--go-deep: #15803d;
		max-width: 36rem;
		min-height: 24rem;
		margin-inline: auto;
	}
	.center {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		text-align: center;
	}
	.party {
		font-size: 3rem;
	}
	.title {
		font-size: clamp(1.5rem, 1.2rem + 1.4vw, 1.9rem);
		font-weight: 700;
		letter-spacing: -0.025em;
		color: var(--text1);
	}
	.sub {
		max-width: 36ch;
		line-height: 1.5;
		color: var(--text2);
	}
	.pills {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		min-height: 2rem;
	}
	.pill {
		border-radius: 100px;
		border: 2px solid #f59e0b;
		background: color-mix(in srgb, #f59e0b 14%, var(--tile3));
		padding: 0.3rem 0.85rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--text1);
	}
	.primary {
		padding: 0.95rem 2rem;
		border-radius: 1rem;
		font-weight: 600;
		color: #fff;
		background: var(--go-deep);
		cursor: pointer;
	}
	.primary:disabled {
		opacity: 0.6;
	}
	.quiet,
	.skip {
		min-height: 2.75rem;
		text-decoration: underline;
		text-underline-offset: 4px;
		cursor: pointer;
	}
	.quiet {
		font-weight: 600;
		color: var(--text1);
	}
	.skip {
		display: block;
		margin: 0.75rem auto 0;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.error {
		color: #ef4444;
	}
</style>
