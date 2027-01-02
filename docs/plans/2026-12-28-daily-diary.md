# Daily Diary (يوميات)

Status: MVP built on branch `daily-diary`. Table SQL in `docs/sql/2026-12-28-diary-entry.sql`.

## Why

Nothing in the app captures the learner's *own* sentences. A daily diary makes them produce
language about their real life, shows them exactly which words they lack, and turns their
corrected sentences into review cards that stick because they're personal.

Core loop: **write or speak → get corrections → save corrections to review → see them again.**

Decisions:
- Name: **Daily Diary**.
- **Premium-only.** Free users see the page with a paywall prompt (reuse `/paywall` flow).
- **One entry per day.** Editing the same day updates that entry.
- **Private.** Owner-only, no sharing.
- **No connection to the tutor** (no tutor handoff, no tutor memory, no
classroom sharing). The diary stands on its own.

## MVP

1. **`/daily-diary` page** — one entry per day, dialect picker (defaults to the user's dialect).
   - Input modes: Arabic script, transliteration (3/7/2 style), or English with Arabic mixed in.
   - **Voice entry** via existing `/api/speech-to-text`.
   - **Daily prompt** shown above the editor ("What did you eat today?"), level-appropriate,
     skippable.
2. **Corrections** — one new endpoint `/api/diary-correct` returning per sentence:
   `{ original, corrected, natural, transliteration, english, explanation }` plus `newWords[]`.
   - Dialect-aware: if they write MSA in an Egyptian diary, show the dialect version.
   - Keep the response schema flat and small (see Gemini notes below).
3. **Listen** — play each corrected sentence with existing `/api/text-to-speech`.
4. **Save to review** — button per corrected sentence → existing `/api/save-sentences`
   (already takes `{ arabic, english, transliteration }` + `dialect`). New words → `/api/save-word`.
5. **Habit** — a diary entry counts toward the daily goal and awards XP via `/api/award-xp`.

### Page flow

The page opens on today's prompt, its status (started / checked) and a **Begin writing** button,
with past entries below. Writing is a full-screen layer (fixed, slides up) with a Done bar and the
dialect picker; it's a shallow-routing history entry (`pushState`), so Back or Esc closes it.
The draft lives in page state while it's closed; it's saved when it's checked. After a check,
**Save entry** (under the corrections) stores the current text with those corrections via
`/api/diary-save` (no new check, no XP) and closes the writer; the start screen then shows the
saved entry.

### Mixed Arabic + English editor

`src/lib/components/diary/DiaryEditor.svelte`: a contenteditable, right to left, where each run
of English (or Latin transliteration) becomes a left-to-right chip (`unicode-bidi: isolate`), so
the two directions never fight. Stored as plain text with English in `[brackets]`
(`src/lib/helpers/diary-text.ts`). The DOM is kept flat; on each finished word it's re-rendered
from segments and the cursor restored by character offset. Line breaks go in as `\n` text.

- **My keyboard**: type anything; Latin words chip on space/punctuation, paste and blur, but
  only while the entry is mostly Arabic script (`writtenInArabic`). A Franco (3/7/2) entry stays
  plain text and switches the editor to left to right.
- **Arabic keys**: `ArabicKeys.svelte`, an on-screen standard-layout keyboard (replaces
  `arabic-virtual-keyboard` here, since that one types into its own textarea). Physical keys
  follow the same layout by `KeyboardEvent.code`, and the device keyboard stays down.
- **+ English word** inserts a chip at the cursor in either mode. Tap a chip to edit it.
- `MixedText.svelte` shows stored text with chips (originals in corrections, past entries).

### Grammar to try

`GrammarToTry.svelte`, above the editor: 3 grammar points at a time from the learner's Tutor Notes
(newest note first, the diary's dialect only), with "Show others". Each is one compact line
(the pattern and its label); tapping it opens the explanation and a link to the note. Read from
`tutor_lesson.extraction` items with `kind: 'concept'` (`grammarFromNotes` in
`src/lib/helpers/diary-grammar.ts`), so no lesson files are fetched. Hidden when there are none.

### Data

Table `diary_entry` (see `docs/sql/2026-12-28-diary-entry.sql`): `id, user_id, day_key, dialect,
prompt, body, corrections (jsonb), check_count, created_at, updated_at`, unique `(user_id, day_key)`.
RLS on with no policies, like the other server-only tables. Input mode isn't stored: the
corrections prompt handles script, transliteration and English mixes on its own.

Checks aren't capped (subscribers only); each re-check replaces the corrections. `check_count`
is kept so heavy use can be spotted, and a cap added back if it's abused. The first check of the day awards 15 XP (`diary_entry`), touches the streak and
logs a `write` activity for the daily goal.

### Gemini notes

- Use `config`, not `generationConfig`, or structured output is silently off.
- Avoid a deeply nested / tightly bounded `responseJsonSchema` (throws "too many states").

## Later

- **Fill-in scaffolds for A1** — "اليوم أنا ___ و ___" with word tiles instead of free typing.
- **Prompts tied to recent lessons** — finished past tense → "Write 3 things you did yesterday."
- **"Say it more naturally" upgrade** shown even when the sentence was correct.
- **Shadowing** — record yourself repeating the corrected version.
- **My mistakes** — recurring error categories over time (gender agreement ×12, prepositions ×7)
  with targeted drills.
- **Quest + push/widget prompt** — "Today's prompt: describe your breakfast."
- **Then vs. now** — resurface an entry from 3 months ago next to today's.
- **Streak calendar** with tiny entry previews.
- **Weekly story** — a short story built from the week's diary words, offered as a reading.
- **Year export** as a PDF keepsake (premium).

## Notes

- Copy must avoid the word "AI".
