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
	}

	let { path, quests, goal, streak }: Props = $props();

	let editing = $state(false);

	// Server data seeds the shared store; the tracker and later refreshes update it.
	$effect(() => {
		const next = { path, quests };
		untrack(() => applyTodayQuests(next));
	});

	const main = $derived(todayQuests.data?.path ?? path);
	const reward = $derived(todayQuests.data?.quests ?? quests);
	const bonus = XP_AWARDS.quests_bonus;

	function go(step: TodayStep) {
		startTodayFlow();
		trackEvent('today_step_started', { kind: step.kind });
	}
</script>

<div class="card">
	{#if editing}
		<GoalPicker initial={goal ?? []} onClose={() => (editing = false)} />
	{:else}
		<!-- Today's path: their own goal, in order, one button -->
		<section class="part" class:is-done={main.allDone} aria-labelledby="today-title">
			<div class="part-head">
				<h2 id="today-title" class="title">Today</h2>
				<span class="meta">{main.completed} of {main.steps.length}</span>
			</div>
			<ol class="rows">
				{#each main.steps as step (step.kind)}
					{@const isNext = step.kind === main.next?.kind}
					<li>
						<a
							href={resolve(step.href as Pathname)}
							class="row"
							class:is-complete={step.complete}
							class:is-next={isNext}
							onclick={() => go(step)}
						>
							<span class="dot" aria-hidden="true">{step.complete ? '✓' : isNext ? '▶' : ''}</span>
							<span class="label">{step.label}</span>
							{#if step.target > 1}
								<span class="count">{step.done}/{step.target}</span>
							{/if}
							{#if step.complete}<span class="sr-only">(done)</span>{/if}
						</a>
					</li>
				{/each}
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
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 1rem 1.1rem 1.1rem;
	}

	.title {
		font-size: 1.2rem;
		font-weight: 700;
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
		margin-bottom: 0.5rem;
	}

	.meta {
		font-size: 0.82rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--text2);
	}

	.rows {
		display: grid;
		gap: 0.4rem;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		border-radius: 0.9rem;
		border: 2px solid transparent;
		padding: 0.55rem 0.7rem;
		background: var(--tile2);
		font-weight: 600;
		color: var(--text1);
		text-decoration: none;
		transition: background 0.18s ease;
	}

	a.row:hover {
		background: var(--tile4);
	}

	.row.is-next {
		border-color: #22c55e;
	}

	.row.is-complete .label {
		color: var(--text2);
		text-decoration: line-through;
	}

	.dot {
		border-radius: 0.35rem;
		color: #fff;
	}

	.is-next .dot {
		border-color: #22c55e;
		color: #22c55e;
	}

	.is-complete .dot {
		border-color: #15803d;
		background: #22c55e;
		color: #fff;
	}

	.label {
		min-width: 0;
		flex: 1;
	}

	.count {
		min-width: 2.3rem;
		text-align: right;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--text2);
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

</style>
