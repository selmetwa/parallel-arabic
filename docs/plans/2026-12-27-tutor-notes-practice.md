# Tutor notes: practice beyond the lesson

## Why

Tutor notes turn a learner's class notes into a lesson. As of 2026-12-27 there have been 24 notes from 5 people, 15 lessons built, and none finished. A 60-step lesson is the only thing a note offers. This plan adds shorter, repeatable ways to practise the same words.

Most of the parts already exist in Classroom. A class session is a `tutor_lesson` row like a solo note, and Classroom already has a story with questions (`generateSessionStory` + `StoryPlay`), a matching game (`GamePlay`), a printable sheet (`LessonSheet`), right/wrong word counts (`wordStats`, `missedOften`), and an AI Tutor chat that stays on one session's words (`sessionPromptBlock`). Solo notes get these too.

## What ships (one branch, `tutor-notes-practice`)

1. **Name lessons.**
   - The upload page gets an optional name field. Extraction keeps that name instead of the auto title ("Work · Phrases · Grammar").
   - The note page gets "Rename" next to the title. `PATCH /api/tutor-notes/[id]` takes `{ title }`, 1–80 characters.
2. **Games from the notes.** `WordGamePage` (Matching pairs, Speed round, Listen & spell, Word scramble) accepts `?notes=<id>` or `?notes=all`. The word list then comes from `GET /api/tutor-notes/words?notes=…` instead of a theme. The dialect is fixed to the note's dialect, and the theme picker shows the note's name. The note page links to each game. Games that need more words than the note has say so, as they already do.
3. **Review.** Building a lesson already puts its words into review. Added:
   - "Just add to review": saves the ticked words without building a lesson (`POST /api/tutor-notes/[id]/save-words`).
   - The ready page shows how many of the note's words are in review and how many are due, with a link.
   - An early review session limited to this note's words is left out on purpose. Rating cards before they are due would throw off their spaced-repetition timing. The quiz (8) covers "practise these now".
4. **A short story from the notes.** `POST /api/tutor-notes/[id]/story`. The story must make sense, so the generator:
   - offers the model up to 14 of the note's words and asks it to pick only the 4–8 that fit one everyday scene, leaving the rest out;
   - makes it plan first (`plan`: setting, characters, what happens, in English), then write;
   - sends a second call that checks the story as a native-speaker editor would (does it make sense, is every sentence natural, is each note word used with its real meaning). If the check fails, it regenerates once with the problems listed;
   - counts how many note words actually appear (`wordsIn`), and retries if fewer than 3;
   - writes at the learner's level, with short sentences.

   The same generator serves Classroom story assignments, so those get the check too. The story is kept on the note (`extraction.practice.story`) and plays in `StoryPlay` at `/notes/[id]/story`. "New story" makes another one.
5. **Practise with the AI Tutor.** `/tutor?session=<id>` already supports solo notes in `sessionForChat`, but the page and the chat API only allowed it behind the Classroom flag. Solo notes now work for subscribers without the flag; Classroom sessions keep it. The note page gets a "Talk it through with the AI Tutor" link, and the tutor's back link returns to the note.
6. **A review sheet before class.** `/notes/[id]/sheet`:
   - `LessonSheet` (words by topic, grammar points with their sentences, Print);
   - above it, "Words to go over with your tutor": the note's words missed in its quizzes and stories (`extraction.practice.results`), plus the review deck's words with lapses. Games aren't scored here; their missed words already go to review.
7. **All my class words.** `/notes/words`:
   - every kept word across the learner's solo notes, with repeats removed (`wordStats`), tagged with the note it came from, filterable by note and by search;
   - shows right/wrong counts, missed-often words first;
   - links to play any game and take the quiz with all of them (`?notes=all`).
8. **A 5-minute quiz.** `/notes/[id]/quiz` (and `/notes/words/quiz` for all words). There are 10 questions, built on the device with no generation call:
   - Arabic → meaning;
   - meaning → Arabic;
   - listen → Arabic, when the word can be spoken.

   It ends with a score and the words missed. Results are saved to the note (`extraction.practice.results`, last 30 kept), and missed words go to review through the games' `saveMissedWords`.

## Storage

There's no new table. Per-note practice lives in the existing `tutor_lesson.extraction` jsonb as `practice: { story?, results? }`, through a store helper that reads the row, merges, and writes. This avoids a migration on the prod DB.

## Checks

- Tests:
  - the quiz builder (`buildNoteQuiz`);
  - the story word picker;
  - the results trimming;
  - the all-words merge.
- The Svelte autofixer on every changed component.
- `svelte-check` at the 210 baseline.
- `vitest run src`.
- The learner checks the layout; there's no screenshot pass.
