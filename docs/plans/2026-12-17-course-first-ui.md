# Course-first UI (Dec 2026)

Goal: the app has a spine. The course sits in the middle, review and the tutor sit beside it, and everything else is one tap away.

## Why (usage data, 28 days to 2026-12-17, first day excluded)

Report: https://claude.ai/artifact/7CGU8iRP6oKUkYrbczZimj

- 97 people active after their first day (55 subscribers).
- **Lessons:** 77 users, 18 regulars (4+ days); 56% of last month's lesson users still use them. Writing (21 regulars) and speaking (12) mostly happen inside lessons.
- **Vocab review:** 28 users, the most frequent (avg 5.3 days).
- **Tutor and games:** 39 users each, 7 regulars each.
- **Everything else is opened once:** Alphabet 73, Dictionary 43, Verb tables 41, Grammar 40, Custom lessons 40, Scenarios 34, Stories 29, Sentences 28, Speak 22, Conjugation drill 16, Watch 6, Tutor notes 4, My words 2 (page reach from PostHog, which can't measure repeat use).
- **Quests** (PostHog since 2026-12-12): 26 people started a Today path step (~23% of signed-in home viewers), 11 finished the path. Steps clicked: lesson 31, review 22, game 17, story 4, speak 4. Side-quest reward: 15 claims by 12 people since launch on 2026-11-25.

## Decisions

- Side quests are removed. Their reward moves to the Today path (part 3).
- Games stays top-level, since it has the same number of regulars as the tutor.
- Mobile bottom tab bar: not in this plan. Revisit after the re-measure.
- Darija (legacy curriculum): home shows a simpler "Continue your course" card with no unit progress until a v2 Darija course exists.
- Nothing is deleted from the app. Low-use sections move into Library.

## 1. Home becomes the course

File: `src/routes/+page.svelte`, loader `src/routes/+page.server.ts`.

From top to bottom:
1. **Course card:** dialect flag and name, level, current unit title, a progress bar ("12 of 35 lessons · 34%"), and one primary button, "Continue: {next lesson}".
   - The next lesson comes from `nextLesson()` in `src/lib/server/today-path.ts`. Export it, or return its result from `loadToday`, so home doesn't query twice.
   - Progress counts `structured_lesson_progress` rows marked completed against `getCurriculumV2(dialect)`, following the speaking track when `prefersSpeaking()`, the same rules as `nextLesson()`.
   - Put the calculation in a pure helper (`src/lib/helpers/course-progress.ts`) with unit tests: the current unit is the module holding the next lesson, and the course is done when there's no next lesson.
   - When a free user has no lesson to open, the button goes to the paywall rather than offering a story.
   - First run, which replaces the "Start here" panel: the same card with "Start: {first lesson}" and "Or learn the alphabet first" for A1 beginners.
2. **Today row:** the main quest (`TodayQuests` cut down to the main quest), shown as one compact row of steps with a done count. Picking or editing the goal (`GoalPicker`) stays.
3. **This unit:** the current module's lessons as done, next or locked dots, with a "See full course" link to `/lessons/structured/{dialect}`.
4. **Two habit cards:** Review (with the count of words due, already loaded as `cappedReviewCount`) and Tutor.
5. **Kept:** "From your tutor" (classroom), and the week strip.
6. **Removed:** the Learn and Practice tile grids, the separate "Pick up where you left off" block (Continue resumes a lesson in progress; a game in progress moves into the Today row's game step) and "Start here". Delete any components and loader fields this leaves unused.

## 2. Sidebar and mobile menu: 18 items down to 5

File: `src/lib/constants/nav.ts`. `Sidebar.svelte` and `MobileMenu.svelte` both read it.

- Top level: Home (course), Review (with a due-count badge), Tutor, Games, Library.
- **Library** is a collapsible group, collapsed by default, with its open state kept in localStorage:
  - Practice: Stories, Sentences, Scenarios, Speak, Watch, Conjugation drill
  - Reference: Alphabet, Grammar, Dictionary, Verb tables, Word lists (Egyptian only)
  - Yours: Custom lessons, Tutor notes, My words, History
- Profile and Login stay where they are now.
- If the current page is inside Library, the group opens and that item is highlighted.
- The due count for the badge is already loaded on home. Add it to the layout data only if that's cheap (one capped count query); otherwise no badge.

## 3. Merge side quests into the Today path reward

Files: `src/lib/constants/quests.ts`, `src/lib/server/quests.ts`, `src/routes/api/quests/claim`, `src/lib/stores/today-quests.svelte.ts`, `TodayQuests.svelte`.

- Remove the side-quest picking, progress and UI (`pickQuests`, `questProgress`, `questExtras`, the side list in `TodayQuests`).
- Finishing the Today path (`path.allDone`) awards `quests_bonus` (+30 XP) once per local day, automatically. There's no claim button. Reuse the `quest_claim` table (`user_id`, `day_key`, `claimed_at`) to record it, so it's paid once.
- Finishing the path on `QUEST_DAYS_FOR_FREEZE` (5) days in a week earns a streak freeze, the same rule as now, capped at `MAX_FREEZES`.
- The claim fires from the client when the store sees `allDone`, through the existing claim endpoint, which checks `allDone` again on the server against `loadToday`.
- Show the reward in the Today row: "Finish today: +30 XP · 3 of 5 days this week for a streak freeze".
- No schema change.
- Events: keep `today_path_done`; rename the claim event to `today_reward_claimed` with `freezeEarned`.

## 4. After a lesson: next, not back

File: `src/lib/components/LessonPlayerV2.svelte`, completion screen at about line 336.

- Outside the Today flow, the primary button becomes "Next: {next lesson title}", which marks this lesson complete and opens the next one. The secondary button is "Back to course".
- Inside the Today flow, `TodayNext` stays as it is.
- Return the next lesson from `/api/structured-lessons/complete`, worked out with the same helper as part 1, so the button doesn't need another fetch.
- Free users: when there's no next lesson they can open, show the trial offer instead (this matches the `hard_daily` test in `2026-12-11-usage-improvements.md`).

## 5. Events

- `home_continue_clicked` {state: start | resume | next}
- `nav_library_toggled` {open}
- `nav_item_clicked` {label, group}
- `lesson_next_clicked`

## Verify

- Unit tests for the course-progress helper (current unit, percentage, speaking track, course finished, free user) and for the reward rule (once a day, freeze after 5 days, cap).
- `npm run check` and the existing tests pass.
- The user checks visually on desktop and an iPhone-sized viewport: home for a new user, a mid-course user, a Darija user and a free user; the sidebar with Library open and closed; the lesson completion screen inside and outside the Today flow.

## Re-measure (about 3 weeks after shipping)

Re-run the usage report queries. Watch lesson regulars (18 now), review users (28 now), the share of signed-in home viewers who start a step, and the Library click spread (to decide what, if anything, to remove later).

## As built (2026-12-17)

- The course helper is `src/lib/helpers/course-progress.ts`. `nextLesson()` in `today-path.ts` uses it and `loadToday()` returns it as `course`.
- A v2 "module" is a whole level (A1, A2…), so the course card shows the current level's lessons as dots ("lesson 8 of 20"), not a separate unit list. The dots sit inside the course card.
- The Today card lost its own Start/Continue button, so home has a single primary button (the course card's). Its rows still link to each step.
- A game in progress shows as a "Continue your game" link under the Today card.
- The Review badge in the sidebar was skipped: it would add a query to every page load.
- Reward: `rewardDecision()` in `src/lib/constants/quests.ts` holds the rule. `claimQuests()` checks `today.path.allDone`. The event is now `today_reward_claimed`.
- Lesson end screen: `LessonPlayerV2` takes `nextLesson`, `onNext` and `nextLocked`. The course tree page works out the next lesson (`nextAfterActive`).
- Tests: `course-progress.test.ts`, `nav.test.ts`, `quests.test.ts` (reward rule). Full suite: 693 passing. svelte-check: 209 errors vs 212 on master (all pre-existing, mostly `safeGetSession` missing from `Locals`).
