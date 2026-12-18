<!-- Design · editorial dashboard · theme-aware (HSL hue-200) · ReadexPro -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { currentDialect } from '$lib/store/store';
	import type { PageData } from './$types';
	import type { Pathname } from '$app/types';
	import ContinueCard from '$lib/components/ContinueCard.svelte';
	import CourseCard from '$lib/components/home/CourseCard.svelte';
	import WordOfTheDay from '$lib/components/WordOfTheDay.svelte';
	import Leaderboard from '$lib/components/Leaderboard.svelte';
	import ArabicMap from '$lib/components/ArabicMap.svelte';
	import WeekStrip from '$lib/components/WeekStrip.svelte';
	import TodayQuests from '$lib/components/TodayQuests.svelte';
	import Landing from '$lib/components/landing/Landing.svelte';
	import { parseGoal } from '$lib/constants/daily-goal';

	let { data }: { data: PageData } = $props();

	// Masthead greeting — neutral defaults render identically on server & client to
	// avoid a hydration mismatch; the time-of-day variant is filled in onMount.
	let greetingEn = $state('Welcome');
	let greetingAr = $state('أهلاً');
	let todayLabel = $state('');

	onMount(() => {
		currentDialect.set('');

		const now = new Date();
		todayLabel = now.toLocaleDateString('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		});
		if (data.user) {
			const h = now.getHours();
			greetingEn = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
			greetingAr = h < 12 ? 'صباح الخير' : 'مساء الخير';
		}
	});
</script>

<!-- Signed-out visitors get the marketing page; learners get their dashboard. -->
{#if !data.user}
	<Landing learners={data.learners} source="home" />
{:else}
	<section class="mx-auto max-w-3xl space-y-6 px-3 pb-12 pt-6 sm:px-8">
		<!-- ── Snippets ──────────────────────────────────────────────────────────── -->

		{#snippet sectionHead(emoji: string, label: string, sub: string)}
			<div class="sec-head">
				<span class="sec-emoji" aria-hidden="true">{emoji}</span>
				<h2>{label}</h2>
				<span class="sec-sub">{sub}</span>
			</div>
		{/snippet}

		<!-- ── The course: where they are and one button to keep going ──────── -->
		{#if data.courseCta}
			<div class="reveal">
				<CourseCard
					dialect={data.userDialect}
					course={data.course}
					cta={data.courseCta}
					courseHref={data.courseHref}
					showAlphabet={data.showAlphabet}
				/>
			</div>
		{/if}

		<!-- ── Today: their daily goal, in order ──────────────────────────────── -->
		{#if data.todayPath && data.quests}
			<div class="reveal" style="animation-delay: 40ms;">
				<TodayQuests
					path={data.todayPath}
					quests={data.quests}
					goal={parseGoal(data.user?.daily_goal)}
					streak={data.currentStreak ?? 0}
				/>
				{#if data.resumeGame}
					<a href={resolve(data.resumeGame.href as Pathname)} class="resume-game">
						Continue your game ({data.resumeGame.progress}) <span aria-hidden="true">→</span>
					</a>
				{/if}
			</div>
		{/if}

		<!-- ── The two habits beside the course ───────────────────────────────── -->
		<div class="reveal grid grid-cols-1 gap-2.5 sm:grid-cols-2" style="animation-delay: 80ms;">
			<ContinueCard
				href="/review"
				icon="🧠"
				title="Review"
				subtitle={data.cappedReviewCount > 0
					? `${data.cappedReviewCount} ${data.cappedReviewCount === 1 ? 'word' : 'words'} due today`
					: 'Nothing due – save words as you learn'}
				variant="green"
				compact
			/>
			<ContinueCard href="/tutor" icon="💬" title="Tutor" subtitle="Practise a conversation" variant="purple" compact />
		</div>

		<!-- ── Classroom: work from the learner's tutor ───────────────────────── -->
		{#if data.fromTutor?.length}
			<div class="reveal" style="animation-delay: 120ms;">
				{@render sectionHead('🧑‍🏫', 'From your tutor', '')}
				<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
					{#each data.fromTutor as item (item.id)}
						<ContinueCard
							href={`/assignments/${item.id}`}
							icon={item.icon}
							title={item.title}
							subtitle={item.subtitle}
							variant="purple"
							compact
						/>
					{/each}
				</div>
			</div>
		{/if}

		<!-- ── Week strip ──────────────────────────────────────────────────────── -->
		{#if data.weekActivityDates}
			<div class="reveal pb-4" style="animation-delay: 160ms;">
				<WeekStrip
					weekActivityDates={data.weekActivityDates}
					weekStartTimestamp={data.weekStartTimestamp}
				/>
			</div>
		{/if}
	</section>
{/if}

<style>
	/* Section headings */
	.sec-head {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		margin-bottom: 0.85rem;
	}

	.sec-emoji {
		font-size: 1.15rem;
		line-height: 1;
	}

	.sec-head h2 {
		font-size: 1.05rem;
		font-weight: 600;
		letter-spacing: -0.02em;
		color: var(--text1);
	}

	.sec-sub {
		margin-left: auto;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
		background: var(--tile3);
		border-radius: 100px;
		padding: 0.2rem 0.65rem;
	}

	.resume-game {
		display: inline-block;
		margin-top: 0.6rem;
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.reveal {
		animation: reveal 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards;
	}

	@media (prefers-reduced-motion: reduce) {
		.reveal {
			animation: none;
		}
	}
</style>
