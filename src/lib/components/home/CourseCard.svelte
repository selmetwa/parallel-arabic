<!-- Home's centre: where the learner is in their dialect's course and one button to keep going. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import type { CourseProgress } from '$lib/helpers/course-progress';
	import { trackEvent } from '$lib/analytics';

	interface Props {
		dialect: string;
		/** Null for dialects without a v2 course: the card shows only the button. */
		course: CourseProgress | null;
		cta: { label: string; href: string; state: string };
		courseHref: string;
		showAlphabet: boolean;
		/**
		 * Today's plan already has the lesson and its button: show just where they
		 * are in the course, as one slim row, so there aren't two big buttons.
		 */
		compact?: boolean;
	}

	let { dialect, course, cta, courseHref, showAlphabet, compact = false }: Props = $props();

	const info = $derived(getDialectInfo(dialect));
	const colors = $derived(dialectAccent(dialect));
	const level = $derived(course?.level ?? null);
	const nextIndex = $derived(level ? level.lessons.findIndex((l) => l.state === 'next') : -1);
</script>

{#if compact}
<section class="slim" style="--accent:{colors.accent}; --deep:{colors.deep};" aria-labelledby="course-title">
	<span class="flag" aria-hidden="true">{info?.flag ?? '🌍'}</span>
	<div class="slim-body">
		<h2 id="course-title" class="slim-title">{info?.name ?? 'Arabic'} course</h2>
		{#if level}
			<p class="slim-sub">
				{level.title}{#if nextIndex >= 0}&nbsp;· lesson {nextIndex + 1} of {level.total}{/if}
			</p>
		{/if}
		<!-- No empty bar before the first lesson: 0% reads as "a long way to go". -->
		{#if course && course.completedLessons > 0}
			<div class="track slim-track" aria-label="{course.completedLessons} of {course.totalLessons} lessons done">
				<div class="fill" style="width: {course.pct}%"></div>
			</div>
		{/if}
		{#if showAlphabet}
			<a href={resolve('/alphabet/learn')} class="slim-alt">Or learn the alphabet first</a>
		{/if}
	</div>
	<a href={resolve(courseHref as Pathname)} class="see">See full course</a>
</section>
{:else}
<section class="course" style="--accent:{colors.accent}; --deep:{colors.deep};" aria-labelledby="course-title">
	<div class="head">
		<span class="flag" aria-hidden="true">{info?.flag ?? '🌍'}</span>
		<div class="min-w-0">
			<p class="kicker">Your course</p>
			<h2 id="course-title" class="title">
				{info?.name ?? 'Arabic'}{#if level}<span class="lvl"> · {level.code}</span>{/if}
			</h2>
		</div>
	</div>

	{#if course && course.totalLessons > 0}
		<div class="meter" aria-label="{course.completedLessons} of {course.totalLessons} lessons done">
			<div class="meter-row">
				<span>{course.completedLessons} of {course.totalLessons} lessons</span>
				<span class="pct">{course.pct}%</span>
			</div>
			<div class="track"><div class="fill" style="width: {course.pct}%"></div></div>
		</div>
	{/if}

	<a href={resolve(cta.href as Pathname)} class="cta" onclick={() => trackEvent('home_continue_clicked', { state: cta.state })}>
		<span class="truncate">{cta.label}</span> <span aria-hidden="true">→</span>
	</a>
	{#if showAlphabet}
		<a href={resolve('/alphabet/learn')} class="alt">Or learn the alphabet first</a>
	{/if}

	{#if level && level.total > 0}
		<div class="unit">
			<div class="unit-row">
				<span class="unit-name">
					{level.title}
					{#if nextIndex >= 0}<span class="unit-pos">· lesson {nextIndex + 1} of {level.total}</span>{/if}
				</span>
				<a href={resolve(courseHref as Pathname)} class="see">See full course</a>
			</div>
			<ol class="dots" aria-label="Lessons in {level.code}: {level.done} of {level.total} done">
				{#each level.lessons as lesson (lesson.id)}
					<li class="dot {lesson.state}" title={lesson.title}>
						<span class="sr-only">{lesson.title}: {lesson.state}</span>
					</li>
				{/each}
			</ol>
		</div>
	{/if}
</section>
{/if}

<style>
	.slim {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		border-radius: 1.1rem;
		background: var(--tile3);
		border: 1px solid var(--tile5);
		padding: 0.85rem 1.1rem;
	}
	.slim .flag {
		font-size: 1.75rem;
	}
	.slim-body {
		min-width: 0;
		flex: 1;
	}
	.slim-title {
		font-size: 1rem;
		font-weight: 800;
		color: var(--text1);
	}
	.slim-sub {
		font-size: 0.85rem;
		color: var(--text2);
	}
	.slim-track {
		height: 0.4rem;
		margin-top: 0.4rem;
	}
	.slim-alt {
		display: inline-block;
		margin-top: 0.3rem;
		font-size: 0.82rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.slim-alt:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
	.slim .see {
		flex-shrink: 0;
		padding: 0.5rem 0;
	}
	.course {
		border-radius: 1.25rem;
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, var(--tile3));
		padding: 1.1rem 1.2rem 1.2rem;
		box-shadow: 0 4px 0 var(--deep);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.9rem;
	}
	.flag {
		font-size: 2rem;
		line-height: 1;
	}
	.kicker {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text2);
	}
	.title {
		font-size: 1.35rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		color: var(--text1);
		line-height: 1.2;
	}
	.lvl {
		color: var(--deep);
	}
	.meter {
		margin-bottom: 1rem;
	}
	.meter-row {
		display: flex;
		justify-content: space-between;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		margin-bottom: 0.35rem;
	}
	.pct {
		color: var(--text1);
	}
	.track {
		height: 0.6rem;
		border-radius: 100px;
		background: var(--tile5);
		overflow: hidden;
	}
	.fill {
		height: 100%;
		border-radius: 100px;
		background: var(--accent);
	}
	.cta {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		max-width: 100%;
		min-height: 3rem;
		border-radius: 100px;
		padding: 0.75rem 1.5rem;
		font-weight: 700;
		color: #fff;
		background: var(--accent);
		box-shadow: 0 4px 0 var(--deep);
		text-decoration: none;
	}
	.cta:active {
		transform: translateY(4px);
		box-shadow: 0 0 0 var(--deep);
	}
	.cta:focus-visible,
	.alt:focus-visible,
	.see:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
	.alt {
		display: block;
		margin-top: 0.75rem;
		text-align: center;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.unit {
		margin-top: 1.1rem;
		padding-top: 0.9rem;
		border-top: 1px solid var(--tile5);
	}
	.unit-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		margin-bottom: 0.6rem;
	}
	.unit-name {
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text1);
	}
	.unit-pos {
		font-weight: 500;
		color: var(--text2);
	}
	.see {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--deep);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.dots {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.dot {
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2px solid var(--tile5);
		background: transparent;
	}
	.dot.done {
		border-color: var(--deep);
		background: var(--accent);
	}
	.dot.next {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.dot.locked {
		opacity: 0.45;
	}
	@media (prefers-reduced-motion: no-preference) {
		.cta {
			transition: transform 0.12s ease, box-shadow 0.12s ease;
		}
	}
</style>
