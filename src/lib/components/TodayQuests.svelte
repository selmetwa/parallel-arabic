<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import type { GoalItem } from '$lib/constants/daily-goal';
	import type { QuestsState } from '$lib/constants/quests';
	import type { TodayPath, TodayStep } from '$lib/helpers/today-path';
	import { startTodayFlow } from '$lib/helpers/today-flow';
	import { XP_AWARDS } from '$lib/helpers/xp-levels';
	import { applyTodayQuests, claimReward, todayQuests } from '$lib/stores/today-quests.svelte';
	import { trackEvent } from '$lib/analytics';
	import GoalPicker from './GoalPicker.svelte';

	interface Props {
		path: TodayPath;
		quests: QuestsState;
		/** Their saved goal, or null when the main quest uses the default steps. */
		goal: GoalItem[] | null;
		streak: number;
		/** The lesson step reopens a lesson left part-way through. */
		lessonResume?: boolean;
	}

	let { path, quests, goal, streak, lessonResume = false }: Props = $props();

	let editing = $state(false);

	// Server data seeds the shared store; the tracker and later refreshes update it.
	$effect(() => {
		const next = { path, quests };
		untrack(() => applyTodayQuests(next));
	});

	const main = $derived(todayQuests.data?.path ?? path);
	const reward = $derived(todayQuests.data?.quests ?? quests);
	const bonus = XP_AWARDS.quests_bonus;
	const hasTutorStep = $derived(main.steps.some((s) => s.kind === 'tutor'));

	/** The one big button's words, for the step that's next. */
	function buttonLabel(step: TodayStep): string {
		if (step.kind === 'lesson') return lessonResume ? 'Continue the lesson' : 'Start the lesson';
		if (step.kind === 'review') return 'Start reviewing';
		if (step.kind === 'game') return 'Play';
		if (step.kind === 'story') return 'Read a story';
		return 'Start';
	}

	function go(step: TodayStep) {
		startTodayFlow();
		trackEvent('today_step_started', { kind: step.kind });
	}
</script>

<div class="card">
	{#if editing}
		<GoalPicker initial={goal ?? []} onClose={() => (editing = false)} />
	{:else}
		<!-- Today's path: their goal, in order and numbered, with one big button on the step that's next -->
		<section class="part" class:is-done={main.allDone} aria-labelledby="today-title">
			<div class="part-head">
				<h2 id="today-title" class="title">Today’s plan</h2>
				<span class="meta">{main.completed} of {main.steps.length} done</span>
			</div>
			<ol class="rows">
				{#each main.steps as step, i (step.kind)}
					{@const isNext = step.kind === main.next?.kind}
					<li class="step" class:is-next={isNext} class:is-complete={step.complete}>
						<div class="step-row">
							<span class="num" aria-hidden="true">{step.complete ? '✓' : i + 1}</span>
							{#if isNext}
								<span class="label">{step.label}</span>
							{:else}
								<a href={resolve(step.href as Pathname)} class="label row-link" onclick={() => go(step)}
									>{step.label}</a
								>
							{/if}
							{#if step.target > 1}
								<span class="count">{step.done}/{step.target}</span>
							{/if}
							{#if step.complete}<span class="sr-only">(done)</span>{/if}
						</div>
						{#if isNext}
							<a href={resolve(step.href as Pathname)} class="go" onclick={() => go(step)}>
								{buttonLabel(step)} <span aria-hidden="true">→</span>
							</a>
						{/if}
					</li>
				{/each}
				{#if !hasTutorStep}
					<li class="step">
						<div class="step-row">
							<span class="num" aria-hidden="true">{main.steps.length + 1}</span>
							<span class="label">Say hello to your tutor <span class="hint">Optional</span></span>
							<a href={resolve('/tutor')} class="tutor-link">Open tutor</a>
						</div>
					</li>
				{/if}
			</ol>
			<div class="actions">
				{#if !main.next}
					<p class="done-note">
						Done for today{streak > 0 ? ` · ${streak}-day streak` : ''}.
						<a href={resolve('/learn/game')} class="link">Practise more</a>
					</p>
				{/if}
				<button type="button" class="link edit" onclick={() => (editing = true)}>
					{goal ? 'Edit today’s goal' : 'Choose your daily goal'}
				</button>
			</div>

			<p class="foot" role="status">
				{#if reward.claimed}
					+{bonus} XP earned today{todayQuests.freezeEarned ? ', and a streak freeze' : ''}.
				{:else if todayQuests.claim === 'sending'}
					Adding your bonus…
				{:else if todayQuests.claim === 'failed'}
					We couldn’t add your bonus. <button type="button" class="link" onclick={claimReward}
						>Try again</button
					>
				{:else if streak === 0}
					Finish today’s plan to start your streak.
				{:else if reward.weekClaims >= reward.daysForFreeze}
					Finish today: +{bonus} XP. You’ve earned this week’s streak freeze.
				{:else}
					Finish today: +{bonus} XP · {reward.weekClaims} of {reward.daysForFreeze} days this week for a streak freeze
				{/if}
			</p>
		</section>
	{/if}
</div>

<style>
	.card {
		border-radius: 1.25rem;
		border: 2px solid #e8a23a;
		background: var(--tile3);
		padding: 1.1rem 1.1rem 1.1rem;
		box-shadow: 0 4px 0 #c4742a;
	}

	.title {
		font-size: 1.25rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--text1);
	}

	.part-head .title {
		margin: 0;
	}

	.part-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.6rem;
	}

	.meta {
		font-size: 0.82rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--text2);
	}

	.rows {
		display: grid;
		gap: 0.3rem;
	}

	.step {
		border-radius: 1rem;
		padding: 0.45rem 0.6rem;
	}

	.step.is-next {
		background: color-mix(in srgb, #e8a23a 16%, var(--tile2));
		padding: 0.85rem 0.85rem 0.95rem;
	}

	.step-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.num {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		border: 2px solid var(--tile5);
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--text2);
	}

	.is-next .num {
		border-color: #e8a23a;
		background: #e8a23a;
		color: #13293d;
	}

	.is-complete .num {
		border-color: #15803d;
		background: #22c55e;
		color: #fff;
	}

	.label {
		min-width: 0;
		flex: 1;
		font-weight: 700;
		color: var(--text1);
	}

	.is-next .label {
		font-size: 1.05rem;
		font-weight: 800;
	}

	.row-link {
		text-decoration: none;
	}

	.row-link:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.is-complete .label {
		color: var(--text2);
		text-decoration: line-through;
	}

	.hint {
		margin-left: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}

	.count {
		min-width: 2.3rem;
		text-align: right;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--text2);
	}

	/* The one big button, on the step that's next */
	.go {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 3rem;
		margin-top: 0.8rem;
		border-radius: 100px;
		padding: 0.75rem 1.5rem;
		font-weight: 800;
		color: #13293d;
		background: #e8a23a;
		box-shadow: 0 4px 0 #b4582a;
		text-decoration: none;
	}

	.go:active {
		transform: translateY(4px);
		box-shadow: 0 0 0 #b4582a;
	}

	.go:focus-visible,
	.tutor-link:focus-visible,
	.row-link:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}

	.tutor-link {
		padding: 0.5rem 0.25rem;
		font-size: 0.88rem;
		font-weight: 700;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.9rem;
		margin-top: 0.85rem;
	}

	.done-note,
	.foot {
		font-size: 0.88rem;
		color: var(--text2);
	}

	.foot {
		margin-top: 0.65rem;
	}

	.link {
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.link:hover {
		color: var(--text1);
	}

	.edit {
		margin-left: auto;
	}

	@media (prefers-reduced-motion: no-preference) {
		.go {
			transition:
				transform 0.12s ease,
				box-shadow 0.12s ease;
		}
	}
</style>
