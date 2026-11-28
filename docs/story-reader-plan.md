# Story reader: full-screen, sentence by sentence

## Context
Stories (`/generated_story/[id]`) render as one long scrolling page. It opens with a title header and a toggle panel, then shows every sentence at once, then key vocab, then the quiz at the very bottom. That's a lot to take in for a learner. The goal is to make reading approachable: clicking a story opens a full-screen reader (no sidebar or nav) that steps through one sentence at a time, the same way `LessonPlayerV2` does for lessons.

Decisions confirmed with the user:
- **The reader is the default** when a story opens. The current scrolling page stays one tap away ("Read as one page").
- **English is hidden** on each sentence until tapped.

A copy of this plan goes to `docs/story-reader-plan.md`, per the repo convention.

## Branch / PR
New branch `story-reader` off `master`, one PR.

## What gets built

### 1. `src/lib/components/story-reader/StoryReader.svelte` (new)
A full-screen overlay. Its shell copies `LessonPlayerV2`:
- `.overlay` (`position:fixed; inset:0; z-index:60; 100dvh`), which covers the sidebar.
- The body scroll lock `$effect` and the `--accent` from `dialectAccent(dialect)`.
- The header: close (X), progress track, and an `n/total` count.
- The toolbar: Back, the story title, the EN / Aa / حَ toggle group, and a "Read as one page" link.

I'll copy the styles rather than extracting a shared shell, so `LessonPlayerV2` stays untouched (no risk to lessons). If the two drift apart, a `PlayerShell` can be pulled out later.

**Props:**
- `story` (title, sentences, keyVocab, quiz)
- `dialect`, `storyId`
- `canReadFull` (isSubscribed), `userId`
- `initialStep`, `completed`
- `onClose`, `onReadAsPage`

**Steps:** a `cover`, then one `sentence` step per sentence, then (if `canReadFull` and there's a quiz) one `quiz` step per question, then `done`.

- **Cover:**
  - The Arabic and English title, plus dialect and difficulty chips.
  - "Words you'll meet": the first 6 `keyVocab` words, each with Arabic, English and an `InlineAudioButton`.
  - A **Start reading** button.
- **Sentence:**
  - The previous 1–2 sentences, faded and Arabic only, above the current one for context.
  - The speaker label if the story has dialogue.
  - `ArabicWordDisplay` (`src/lib/components/dialect-shared/story/components/ArabicWordDisplay.svelte`). Tap-to-define opens `DefinitionModal`, with the same `setActiveWord` and `saveWord` logic as the page today.
  - An `AudioButton` for the sentence.
  - English is hidden behind a **Show translation** button, which reveals it for that sentence only. The EN toggle turns English on for every sentence. Transliteration and tashkeel follow their toggles. Tashkeel only appears when `sentenceHasValidTashkeel` passes, a helper I'll move to a shared util (see section 4).
- **Quiz step:** a small in-file component styled like `LessonMcqStep`. The story quiz has a different shape (`question`, `options[{id,text,isCorrect}]`, `optionLanguage`, `hint`), so `LessonMcqStep` can't be reused directly. The flow is pick → check → feedback, with the explanation once answered, then Continue. Arabic options get an `InlineAudioButton`. The existing `story_quiz_answer_submitted` event fires on each answer.
- **Done:**
  - `SignatureWord` with the first keyVocab word, or أحسنت if there's none.
  - The score, if there was a quiz.
  - The existing `story_complete` XP award (`/api/award-xp`, `showXpToast`, `userXp` and `userLevel` updates, `story_completed` event), moved here from `handleMarkStoryDone` and run automatically when `done` is reached. It's skipped if the story is already completed.
  - **Save words to review**, which uses the same `/api/save-sentences` call as the page's "Save All to Review".
  - `TodayNext justFinished="story"`.
  - For non-subscribers, the same signup/subscribe CTA the page shows today, using `PaywallModal`, instead of the quiz and XP.

**Mobile layout: CTAs pinned to the bottom of the screen.** Every step's main action sits in a fixed footer bar, inside the overlay's flex column, below a scrollable `main`. The footer uses `padding-bottom: env(safe-area-inset-bottom)` and is always visible, so nothing needs scrolling to reach. The actions are:
- **Start reading** on the cover
- **Back** and **Next** on sentences
- **Check**, then **Continue**, on quiz steps
- **Finish** on the done step

On desktop the same footer sits under the content, centred with a max width.

**Navigation:**
- Footer buttons: Back and a big **Next**.
- Desktop: `←`/`→` and Space, ignored while the definition modal is open.
- Mobile: a horizontal swipe using pointer events with a ~50px threshold, ignoring vertical scrolls.
- **Play all:** `StoryAudioButton` sits in the toolbar. Its `onSentenceChange(index)` jumps the reader to that sentence step.

**Progress:** on each step change, POST `/api/user-preferences/last-content` with `{ last_content_type: 'stories', last_content_id: storyId, last_content_position: step, last_content_dialect }`, the same as `LessonPlayerV2.saveProgress()`. This only runs for signed-in users and is fire-and-forget. Today nothing records stories, which is why the "Continue reading" card on `/stories` never shows. This fixes that.

**Analytics:** `story_viewed` stays where it is. The reader adds `story_reader_step` (on the furthest step reached, debounced) and `story_reader_switched_to_page`.

### 2. `src/routes/generated_story/[id]/+page.server.ts`
Add `initialStep`, using the `user` from `await parent()`, the same source `/stories/+page.server.ts` uses. If `user.last_content_type === 'stories'`, `last_content_id === params.id` and the story isn't completed, `initialStep` is `last_content_position`. Otherwise it's 0.

### 3. `src/routes/generated_story/[id]/+page.svelte`
- New `view` state, `'reader' | 'page'`, defaulting to `'reader'`. A `?view=page` query param starts in page mode.
- `{#if view === 'reader'}<StoryReader … onClose={() => goto('/stories')} onReadAsPage={() => (view = 'page')} />{:else}` the existing markup, unchanged.
- The page view gets one small "Read step by step" button next to "Back to Stories" that sets `view = 'reader'`.
- Move `filterValidSentences` and `sentenceHasValidTashkeel` into `src/lib/helpers/story-sentences.ts`, so the page and the reader share them.
- Everything else on the page stays as it is (surgical).

### 4. `src/lib/helpers/story-sentences.ts` (new)
`filterValidSentences`, `stripTashkeel` and `sentenceHasValidTashkeel`, moved out of the page. A small vitest suite (`story-sentences.test.ts`) covers the valid and invalid tashkeel cases and filtering.

## Out of scope
- The older static story routes (`/stories/[story]` and `/egyptian-arabic/stories/[story]`). These can adopt the reader later.
- Changes to `LessonPlayerV2`.
- Story generation.

## Verification
- Run `svelte-autofixer` on `StoryReader.svelte` and the edited page until it's clean.
- `rtk proxy npx svelte-check --threshold error`: no new errors in the touched files.
- `npx vitest run src/lib/helpers/story-sentences.test.ts`.
- `npm run build` passes.
- Manual check on `npm run dev` (you check visually):
  - Open a story from `/stories`. The reader covers the sidebar.
  - Step through with buttons, arrow keys and swipe (mobile width).
  - At mobile width, every step's CTA is in the bottom bar without scrolling, including on long sentences and quiz steps.
  - Tap a word and see the definition.
  - Show translation reveals English for that sentence only. The EN toggle turns it on everywhere.
  - Play all advances the steps.
  - The quiz steps work, and the done step awards XP once.
  - Close mid-story, and `/stories` shows "Continue reading", which reopens on the same sentence.
  - "Read as one page" shows the old page, and `?view=page` opens it directly.
  - Logged out: the reader works, and the done step shows the signup CTA with no quiz.
