<script lang="ts">
	import { guidedEnabledFor } from '$lib/constants/feature-flags';
	import { fade, fly } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { dialectAccent } from '$lib/constants/dialect-accents';
	import PaywallModal from '$lib/components/PaywallModal.svelte';
	import type { PaywallLesson } from '$lib/constants/paywall';
	import AuthModal from '$lib/components/AuthModal.svelte';
    import LessonPlayer from '$lib/components/LessonPlayer.svelte';
    import LessonPlayerV2 from '$lib/components/LessonPlayerV2.svelte';
    import LessonPath from '$lib/components/LessonPath.svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, untrack } from 'svelte';
	import WelcomeBanner from '$lib/components/WelcomeBanner.svelte';
	import { isNativeApp } from '$lib/helpers/is-native-app';
	import { trackEvent } from '$lib/analytics';
	import { grammarForLesson } from '$lib/data/grammar/lesson-notes';
	import { SPEAK_PREFIX } from '$lib/constants/lesson-tracks';

	let { data } = $props();
	let isModalOpen = $state(false);
	let isAuthModalOpen = $state(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let activeLesson = $state<any>(null);
	let isAutoOpening = $state(false);

	// ?welcome=trial|subscribed: they just started a trial or subscribed and were sent
	// here (/pricing/subscribed on web, the Apple purchase in the app).
	const welcomeKind = untrack(() => page.url.searchParams.get('welcome'));
	let showWelcome = $state(welcomeKind === 'trial' || welcomeKind === 'subscribed');
	let isNative = $state(false);

	/** The trial end date, stored in seconds (or ms), as "Dec 19". */
	function trialEndLabel(value: unknown): string | null {
		const n = Number(value);
		if (!value || !Number.isFinite(n)) return null;
		return new Date(n < 1e12 ? n * 1000 : n).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	let welcomeDetail = $derived.by(() => {
		if (welcomeKind !== 'trial') return '';
		const end = trialEndLabel(data.user?.subscription_end_date);
		return `${end ? `Free until ${end} · ` : ''}cancel any time in ${isNative ? 'Settings' : 'your profile'}`;
	});
	let welcomeLead = $derived(welcomeKind === 'trial' ? 'Your free week has started.' : "You're subscribed.");

	// Egyptian Arabic uses the new heavy-practice v2 lessons + player.
	const useV2 = (data as { useV2?: boolean }).useV2 ?? false;

	// Lessons | Speaking switch. Speaking units share topic IDs with the lessons;
	// their progress and resume pointer use the `speak:` prefix.
	let track = $derived((data as { track?: string }).track === 'speaking' ? 'speaking' : 'lessons');
	let hasSpeaking = $derived((data as { hasSpeaking?: boolean }).hasSpeaking ?? false);
	const progressId = (topicId: string) => (track === 'speaking' ? `${SPEAK_PREFIX}${topicId}` : topicId);
	const trackQuery = () => (track === 'speaking' ? '&track=speaking' : '');
	const guidedQuery = () => (track === 'speaking' && guidedEnabledFor(data.user?.email) ? '&guided=1' : '');

	/** Remember the tab, so the course and Home open on it next time. */
	function saveTrack(choice: 'lessons' | 'speaking') {
		if (!data.user) return;
		fetch('/api/user-preferences', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ preferred_track: choice }),
			keepalive: true
		}).catch(() => {});
	}

	// Dialect display names
	const dialectNames: Record<string, string> = {
		'egyptian-arabic': 'Egyptian Arabic',
		'darija': 'Moroccan Darija',
		'fusha': 'Modern Standard Arabic',
		'levantine': 'Levantine Arabic',
		'iraqi': 'Iraqi Arabic',
		'khaleeji': 'Gulf Arabic (Khaleeji)',
		'saudi': 'Saudi Arabic (Hijazi)'
	};

	// A small calligraphic accent per dialect for the header
	const dialectGlyphs: Record<string, string> = {
		'egyptian-arabic': 'مصر',
		'darija': 'المغرب',
		'fusha': 'الفصحى',
		'levantine': 'الشام',
		'iraqi': 'العراق',
		'khaleeji': 'الخليج',
		'saudi': 'السعودية'
	};

	const dialectName = dialectNames[data.dialect] || data.dialect;
	const dialectGlyph = dialectGlyphs[data.dialect] || 'العربية';

	const { accent, deep } = $derived(dialectAccent(data.dialect));

	// Transform curriculum into a flat list of lesson nodes for the path
	let lessonPositions = $derived.by(() => {
		const nodes = [];
		let index = 0;
		let previousCompleted = true; // First lesson is always available if it exists
		const isSubscribed = data.isSubscribed || data.hasActiveSubscription;
		const isWhitelisted = data.isWhitelisted || false;
		// The speaking track starts at its first written unit (it has no alphabet unit).
		const firstIndex =
			track === 'speaking'
				? Math.max(0, data.curriculum.flatMap((m) => m.topics).findIndex((t) => data.existingLessons[t.id]?.exists))
				: 0;

		for (const module of data.curriculum) {
			for (const topic of module.topics) {
				const lessonInfo = data.existingLessons[topic.id];
				const exists = lessonInfo?.exists ?? false;
				const progress = data.userProgress?.[topic.id];
				const isCompleted = progress?.status === 'completed';
				const isFirstLesson = index === firstIndex;

				// Determine status logic
				let status: 'completed' | 'active' | 'locked' = 'locked';

				if (!exists) {
					// Lesson doesn't exist yet
					status = 'locked';
				} else if (isWhitelisted || isSubscribed) {
					// Whitelisted and subscribed users: all existing lessons are unlocked
					if (isCompleted) {
						status = 'completed';
					} else {
						status = 'active';
					}
					previousCompleted = true; // Always allow next lessons for whitelisted/subscribed users
				} else if (!isFirstLesson && !isSubscribed) {
					// All lessons except the first one require subscription
					status = 'locked';
					// Don't update previousCompleted - keep it as is so progression logic still works
				} else if (isCompleted) {
					// Lesson is completed
					status = 'completed';
					previousCompleted = true; // Allow next lesson
				} else if (previousCompleted) {
					// Previous lesson is completed (or this is the first one), so this one is active
					status = 'active';
					previousCompleted = false; // Block next lessons until this is completed
				} else {
					// Previous lesson not completed, so this one is locked
					status = 'locked';
				}

				nodes.push({
					id: topic.id,
					title: topic.title,
					description: topic.description,
					moduleTitle: module.title,
					level: 'Beginner',
					dialect: data.dialect,
					status: status,
					isPaywalled: !isFirstLesson && !isSubscribed && !isWhitelisted
				});
				index++;
			}
		}
		return nodes;
	});

	// The lesson after the open one, for its completion screen: the next one they
	// haven't finished, skipping lessons not written yet.
	let nextAfterActive = $derived.by(() => {
		if (!activeLesson) return null;
		const i = lessonPositions.findIndex((l) => l.id === activeLesson.topicId);
		if (i < 0) return null;
		return (
			lessonPositions
				.slice(i + 1)
				.find((l) => l.status === 'active' || (l.status === 'locked' && l.isPaywalled)) ?? null
		);
	});

	async function openNextLesson() {
		const next = nextAfterActive;
		trackEvent('lessons_lesson_completed', { lesson_id: activeLesson?.topicId, dialect: activeLesson?.dialect, track });
		activeLesson = null;
		await invalidateAll();
		const fresh = next && lessonPositions.find((l) => l.id === next.id);
		if (fresh) await handleLessonClick(fresh);
	}

	// Progress summary for the header meter
	let completedCount = $derived(lessonPositions.filter((l) => l.status === 'completed').length);
	let totalCount = $derived(lessonPositions.length);
	let progressPct = $derived(totalCount ? Math.round((completedCount / totalCount) * 100) : 0);

	function handleCloseModal() {
		isModalOpen = false;
	}

	/** The locked lesson the paywall previews: its title now, its first words once loaded. */
	let paywallLesson = $state<PaywallLesson | null>(null);

	async function openLessonPaywall(lessonNode: { id: string; title: string; description?: string; dialect: string }) {
		paywallLesson = { title: lessonNode.title, description: lessonNode.description };
		isModalOpen = true;
		if (!useV2) return;
		try {
			const res = await fetch(`/api/lessons-v2/${lessonNode.id}?dialect=${encodeURIComponent(lessonNode.dialect)}${trackQuery()}${guidedQuery()}`);
			if (!res.ok) return;
			const lesson = await res.json();
			const intro = lesson.steps?.find((step: { type: string }) => step.type === 'vocab-intro');
			const words = (intro?.items ?? lesson.vocab ?? []).slice(0, 4).map((w: { arabic: string; arabicTashkeel?: string; transliteration: string; english: string }) => ({
				arabic: w.arabicTashkeel || w.arabic,
				transliteration: w.transliteration,
				english: w.english
			}));
			// Only if the paywall is still showing this lesson.
			if (words.length && paywallLesson?.title === lessonNode.title) paywallLesson = { ...paywallLesson, words };
		} catch {
			// The preview is a nice-to-have: the paywall works without it.
		}
	}

    async function handleLessonClick(lessonNode: any) {
        // Check authentication first
        if (!data.user || !data.session) {
            trackEvent('lessons_auth_required', { lesson_id: lessonNode.id, dialect: lessonNode.dialect, track });
            isAuthModalOpen = true;
            return;
        }

        if (lessonNode.status === 'locked') {
            // Check if it's paywalled
            if (lessonNode.isPaywalled) {
                trackEvent('lessons_paywall_triggered', { lesson_id: lessonNode.id, dialect: lessonNode.dialect, track });
                openLessonPaywall(lessonNode);
                return;
            }

            // Find the previous lesson that needs to be completed
            const currentIndex = lessonPositions.findIndex(l => l.id === lessonNode.id);
            if (currentIndex > 0) {
                const previousLesson = lessonPositions[currentIndex - 1];
                console.warn(`Lesson locked: complete "${previousLesson.title}" first.`);
            } else {
                console.warn('Lesson not available yet.');
            }
            return;
        }

        try {
            trackEvent('lessons_lesson_opened', {
                lesson_id: lessonNode.id,
                dialect: lessonNode.dialect,
                lesson_title: lessonNode.title,
                track
            });

            // Mark lesson as started if user is logged in
            if (data.user) {
                try {
                    await fetch('/api/structured-lessons/start', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            topicId: progressId(lessonNode.id),
                            dialect: lessonNode.dialect
                        })
                    });
                } catch (e) {
                    console.error('Failed to mark lesson as started:', e);
                    // Continue anyway - not critical
                }
            }

            // Load lesson — v2 (Egyptian) uses the dedicated heavy-practice endpoint.
            const lessonUrl = useV2
                ? `/api/lessons-v2/${lessonNode.id}?dialect=${encodeURIComponent(lessonNode.dialect)}${trackQuery()}${guidedQuery()}`
                : `/api/lessons/${lessonNode.id}?dialect=${encodeURIComponent(lessonNode.dialect)}`;
            // Guided lessons name their recordings, which change when a line is re-recorded:
            // a copy saved by the browser could ask for clips that no longer exist.
            const response = await fetch(lessonUrl, track === 'speaking' ? { cache: 'no-cache' } : undefined);
            if (!response.ok) throw new Error('Failed to load lesson');
            const lessonData = await response.json();

            // Ensure topicId and dialect are set for completion tracking
            activeLesson = {
                ...lessonData,
                topicId: lessonNode.id,
                dialect: lessonNode.dialect
            };
        } catch (e) {
            console.error(e);
        }
    }

	onMount(async () => {
		isNative = isNativeApp();
		if (!data.autoOpenLessonId) return;
		const targetLesson = lessonPositions.find(l => l.id === data.autoOpenLessonId);
		if (!targetLesson) return;
		isAutoOpening = true;
		try {
			await handleLessonClick(targetLesson);
		} finally {
			isAutoOpening = false;
		}
	});
</script>

{#if activeLesson}
    {@const initialStepValue =
        data.user?.last_content_id === progressId(activeLesson?.topicId)
            ? (data.user?.last_content_position ?? 0)
            : (activeLesson?.topicId === data.autoOpenLessonId && data.autoOpenStep !== null
                ? (data.autoOpenStep ?? 0)
                : 0)}
    {#if useV2}
        <LessonPlayerV2
            lesson={activeLesson}
            user={data.user}
            initialStep={initialStepValue}
            welcome={showWelcome && activeLesson?.topicId === data.autoOpenLessonId
                ? { title: `${welcomeLead} This is lesson 1 of your plan.`, detail: welcomeDetail }
                : null}
            onWelcomeDismiss={() => (showWelcome = false)}
            nextLesson={nextAfterActive?.status === 'active' ? { title: nextAfterActive.title } : null}
            nextLocked={nextAfterActive?.status === 'locked'}
            onNext={openNextLesson}
            onClose={async () => {
                showWelcome = false;
                activeLesson = null;
                await invalidateAll();
            }}
            onLessonComplete={async () => {
                trackEvent('lessons_lesson_completed', {
                    lesson_id: activeLesson?.topicId,
                    dialect: activeLesson?.dialect,
                    track
                });
                activeLesson = null;
                await invalidateAll();
            }}
        />
    {:else}
        <LessonPlayer
            lesson={activeLesson}
            user={data.user}
            initialStep={initialStepValue}
            onClose={async () => {
                // Close the lesson player first
                activeLesson = null;
                // Refetch data to show updated completion status
                await invalidateAll();
            }}
            onLessonComplete={async () => {
                trackEvent('lessons_lesson_completed', {
                    lesson_id: activeLesson?.topicId,
                    dialect: activeLesson?.dialect
                });
                // Close the lesson player first (completion already marked in LessonPlayer)
                activeLesson = null;

                // Refetch data to show updated completion status
                // This will reload the page data including userProgress
                await invalidateAll();

                // User is now back on the structured lessons page with updated data
                // The next lesson should now be unlocked if it exists
            }}
        />
    {/if}
{/if}

<PaywallModal source="lesson" lesson={paywallLesson} isOpen={isModalOpen} {handleCloseModal}></PaywallModal>
<AuthModal isOpen={isAuthModalOpen} handleCloseModal={() => isAuthModalOpen = false}></AuthModal>

<section class="page" style="--accent:{accent}; --deep:{deep};">
	<div class="inner">
		<a href={resolve('/lessons/structured')} class="back">
			<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" />
			</svg>
			Structured lessons
		</a>

		<!-- No lesson to open straight away (a dialect without v2 lessons): the banner goes here instead. -->
		{#if showWelcome && !data.autoOpenLessonId}
			<div class="welcome-wrap">
				<WelcomeBanner
					title={`${welcomeLead} Start with the first lesson below.`}
					detail={welcomeDetail}
					onDismiss={() => (showWelcome = false)}
				/>
			</div>
		{/if}

		<header class="hero rise">
			<span class="glyph" dir="rtl" aria-hidden="true">{dialectGlyph}</span>
			<h1>{dialectName}</h1>
			<p>{track === 'speaking' ? 'Speaking path' : 'Learning path'}</p>
			{#if hasSpeaking}
				<nav class="tracks" aria-label="Choose a path">
					<a href="?track=lessons" onclick={() => saveTrack('lessons')} class="track-link" class:on={track === 'lessons'} aria-current={track === 'lessons' ? 'page' : undefined} data-sveltekit-noscroll>Lessons</a>
					<a href="?track=speaking" onclick={() => saveTrack('speaking')} class="track-link" class:on={track === 'speaking'} aria-current={track === 'speaking' ? 'page' : undefined} data-sveltekit-noscroll>Speaking</a>
				</nav>
			{/if}
			{#if totalCount > 0}
				<div class="meter">
					<div class="meter-row">
						<span>{completedCount} of {totalCount} lessons</span>
						<span class="meter-pct">{progressPct}%</span>
					</div>
					<div class="meter-track">
						<div class="meter-fill" style="width: {progressPct}%"></div>
					</div>
				</div>
			{/if}
		</header>

		<LessonPath
			stops={lessonPositions.map((lesson, i) => {
				const grammar = grammarForLesson(lesson.id, lesson.dialect).length > 0;
				return {
					id: lesson.id,
					title: lesson.title,
					status: lesson.status,
					label: `Lesson ${i + 1}`,
					note: lesson.description,
					group: lesson.moduleTitle,
					badge: grammar ? { icon: '📖', label: 'Grammar' } : undefined
				};
			})}
			onSelect={(i) => handleLessonClick(lessonPositions[i])}
		/>
	</div>
</section>

<style>
	.page {
		min-height: 100vh;
		overflow-x: hidden;
		padding: 1.5rem 1.25rem 6rem;
	}

	.inner {
		max-width: 42rem;
		margin: 0 auto;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
		transition:
			transform 0.2s ease,
			color 0.2s ease;
	}
	.back:hover {
		color: var(--text1);
		transform: translateX(-3px);
	}
	.back svg {
		width: 1rem;
		height: 1rem;
	}

	.welcome-wrap {
		margin-top: 1rem;
	}

	/* Header */
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2rem;
		text-align: center;
	}
	.glyph {
		font-size: 1.6rem;
		font-weight: 600;
		line-height: 1.2;
		color: var(--accent);
	}
	.hero h1 {
		margin-top: 0.3rem;
		font-size: clamp(2.2rem, 6.5vw, 3.2rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.035em;
		color: var(--text1);
	}
	.hero p {
		margin-top: 0.5rem;
		font-size: 0.95rem;
		color: var(--text2);
	}

	.tracks {
		display: inline-flex;
		gap: 0.25rem;
		margin-top: 0.9rem;
		padding: 0.25rem;
		border-radius: 100px;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	.track-link {
		padding: 0.35rem 1.1rem;
		border-radius: 100px;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text2);
		text-decoration: none;
		transition: background 0.15s ease, color 0.15s ease;
	}
	.track-link.on {
		background: var(--accent);
		color: #fff;
	}
	.meter {
		width: 100%;
		max-width: 20rem;
		margin-top: 1.5rem;
	}
	.meter-row {
		display: flex;
		justify-content: space-between;
		margin-bottom: 0.45rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--text2);
	}
	.meter-pct {
		color: var(--text1);
	}
	.meter-track {
		height: 0.65rem;
		overflow: hidden;
		border-radius: 100px;
		background: var(--tile4);
	}
	.meter-fill {
		height: 100%;
		border-radius: 100px;
		background: var(--accent);
		transition: width 0.7s ease-out;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(18px) scale(0.92);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	.rise {
		animation: rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
	}
	@media (prefers-reduced-motion: reduce) {
		.rise {
			animation: none;
		}
		.back {
			transition: none;
		}
	}
</style>
