# Voice-led lesson in onboarding (2026-12-30)

All Egyptian and Levantine learners try a minute of a real guided
lesson instead of the Read and Practice screens. C1 and C2 get the
B2 one, the highest recorded. Other dialects keep
the old steps. Ships after the guided lessons themselves,
and after the Levantine B1–B2 recordings are uploaded (`npm run upload:guided`).

- **Before** (PostHog, 12–30 Dec): 159 Egyptian and Levantine learners started the practice
  conversation and 90 (57%) finished. Across all dialects 411 reached it, 358 the next screen.
- **Try it:** `OnboardingGuided.svelte` plays beats picked in `src/lib/guided/onboarding.ts`.
  One wrong answer and the tutor moves on. "Just listen" plays it with no microphone.
- **Where they start:** `firstLesson()` returns the first voice-led lesson at their level, which
  covers the plan, the trial welcome, the first-run home card and the nudge emails.
- **Trial offer:** the lesson count leads the benefits.
- **Measuring:** same `onboarding_conversation_*` events, with `scenario: 'guided'`. Compare
  finish rate and trial starts with the weeks before, using the other dialects as the reference.
