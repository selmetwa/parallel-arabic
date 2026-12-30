<!-- Design · editorial dashboard · theme-aware (HSL hue-200) · ReadexPro -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { currentDialect } from '$lib/store/store';
	import type { PageData } from './$types';
	import type { Pathname } from '$app/types';
	import ContinueCard from '$lib/components/ContinueCard.svelte';
	import CourseCard from '$lib/components/home/CourseCard.svelte';
	import SpeakingOffer from '$lib/components/home/SpeakingOffer.svelte';
	import WordOfTheDay from '$lib/components/WordOfTheDay.svelte';
	import Leaderboard from '$lib/components/Leaderboard.svelte';
	import ArabicMap from '$lib/components/ArabicMap.svelte';
	import WeekStrip from '$lib/components/WeekStrip.svelte';
	import TodayQuests from '$lib/components/TodayQuests.svelte';
	import Landing from '$lib/components/landing/Landing.svelte';
	import { parseGoal } from '$lib/constants/daily-goal';
	import { trackEvent } from '$lib/analytics';

	let { data }: { data: PageData } = $props();

	// Today's plan owns the lesson button when it has a lesson step; the course card then goes slim.
	const hasLessonStep = $derived(!!data.todayPath?.steps.some((s) => s.kind === 'lesson'));
	const hasReviewStep = $derived(!!data.todayPath?.steps.some((s) => s.kind === 'review'));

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

		<!-- ── Greeting, streak and the week ──────────────────────────────────── -->
		<div class="reveal space-y-3">
			<div class="flex items-center justify-between gap-3">
				<h1 class="greeting">{greetingEn}</h1>
				{#if (data.currentStreak ?? 0) > 0}
					<span class="streak-chip">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5z"></path></svg>
						{data.currentStreak}-day streak
					</span>
				{/if}
			</div>
			{#if data.weekActivityDates}
				<WeekStrip weekActivityDates={data.weekActivityDates} weekStartTimestamp={data.weekStartTimestamp} />
			{/if}
		</div>

		<!-- ── The course in full, when today's plan has no lesson to start ──── -->
		{#if data.courseCta && !hasLessonStep}
			<div class="reveal" style="animation-delay: 40ms;">
				<CourseCard
					dialect={data.userDialect}
					course={data.course}
					cta={data.courseCta}
					courseHref={data.courseHref}
					showAlphabet={data.showAlphabet}
				/>
			</div>
		{/if}

		<!-- ── Today: their daily goal, in order, with the one big button ──────── -->
		{#if data.todayPath && data.quests}
			<div class="reveal" style="animation-delay: 60ms;">
				<TodayQuests
					path={data.todayPath}
					quests={data.quests}
					goal={parseGoal(data.user?.daily_goal)}
					streak={data.currentStreak ?? 0}
					lessonResume={data.courseCta?.state === 'resume'}
				/>
				{#if data.resumeGame}
					<a href={resolve(data.resumeGame.href as Pathname)} class="resume-game">
						Continue your game ({data.resumeGame.progress}) <span aria-hidden="true">→</span>
					</a>
				{/if}
			</div>
		{/if}

		<!-- ── Voice-led lessons, for someone taking the regular ones ─────────── -->
		{#if data.speakingOffer}
			<div class="reveal" style="animation-delay: 70ms;">
				<SpeakingOffer dialect={data.userDialect} offer={data.speakingOffer} />
			</div>
		{/if}

		<!-- ── Where they are in the course, slim: the plan above has the lesson ─ -->
		{#if data.courseCta && hasLessonStep}
			<div class="reveal" style="animation-delay: 80ms;">
				<CourseCard
					dialect={data.userDialect}
					course={data.course}
					cta={data.courseCta}
					courseHref={data.courseHref}
					showAlphabet={data.showAlphabet}
					compact
				/>
			</div>
		{/if}

		<!-- ── Review, when today's plan doesn't already include it ───────────── -->
		{#if !hasReviewStep && data.cappedReviewCount > 0}
			<div class="reveal" style="animation-delay: 100ms;">
				<ContinueCard
					href="/review"
					icon="🧠"
					title="Review"
					subtitle={`${data.cappedReviewCount} ${data.cappedReviewCount === 1 ? 'word' : 'words'} due today`}
					variant="green"
					compact
				/>
			</div>
		{/if}

		<!-- ── For a learner not ready for a full lesson ─────────────────────── -->
		<div class="reveal" style="animation-delay: 120ms;">
			<h2 class="quick-title">Short on time? Try one of these</h2>
			<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
				<a href={resolve('/stories')} class="quick" onclick={() => trackEvent('home_quick_clicked', { kind: 'story' })}>
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"></path><path d="M4 21V5"></path><path d="M8 7h6"></path></svg>
					<span class="quick-name">Read a short story</span>
					<span class="quick-sub">Tap any word to see what it means</span>
				</a>
				<a href={resolve('/how-to-say/[slug]', { slug: 'how-are-you' })} class="quick" onclick={() => trackEvent('home_quick_clicked', { kind: 'phrase' })}>
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v10H9l-5 4z"></path><path d="M8 9h8"></path><path d="M8 12h5"></path></svg>
					<span class="quick-name">Hear a phrase</span>
					<span class="quick-sub">"How are you?" in every dialect</span>
				</a>
				<a href={resolve('/learn/game')} class="quick" onclick={() => trackEvent('home_quick_clicked', { kind: 'game' })}>
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="4"></rect><path d="M8 11v3"></path><path d="M6.5 12.5h3"></path><circle cx="15.5" cy="12" r="1"></circle><circle cx="17.5" cy="14" r="1"></circle></svg>
					<span class="quick-name">Play a word game</span>
					<span class="quick-sub">A quick round in your dialect</span>
				</a>
			</div>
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

	.greeting {
		font-size: 1.6rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--text1);
	}

	.streak-chip {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.45rem 0.85rem;
		font-size: 0.9rem;
		font-weight: 800;
		color: var(--text1);
	}

	.streak-chip svg {
		color: #c2410c;
	}

	.quick-title {
		margin-bottom: 0.6rem;
		font-size: 1.05rem;
		font-weight: 700;
		color: var(--text1);
	}

	.quick {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 1rem;
		background: var(--tile3);
		padding: 0.9rem 1rem;
		color: var(--text1);
		text-decoration: none;
		transition: background 0.18s ease;
	}

	.quick:hover {
		background: var(--tile4);
	}

	.quick:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}

	.quick svg {
		color: #2f7a57;
	}

	.quick-name {
		font-weight: 800;
	}

	.quick-sub {
		font-size: 0.85rem;
		color: var(--text2);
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
