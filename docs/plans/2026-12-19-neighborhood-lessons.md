# Neighborhood: chapters built from the course units

## Why

The 11 A1 chapters taught 72 hand-written phrases. The units behind them hold far more: per unit 15 vocab words, about 100 practice steps, 2 reading passages, 4 model conversations, 7 exchanges and a role-play, all with tashkeel, transliteration, English and word glosses. Built from that, a chapter covers its units for real, so marking them done in the course is honest.

## Sources

- Lesson track: `content/lessons-v2/egyptian-arabic/eg-a1-uNN.json`, downloaded from Storage (`structured_lesson/egyptian-arabic-v2/`). Steps: vocab-intro, multiple-choice, translate, reorder, speaking, reading, tutor-conversation.
- Speaking track: `content/speaking-v2/egyptian-arabic/eg-a1-uNN.json` (u02–u20): conversations, exchanges, role-play.

## A chapter is a list of beats

| Beat | Comes from | Shown as | Started by |
|---|---|---|---|
| `lesson` | lesson-track vocab and drills, in two parts per unit (vocab-intros 1–2, then 3–4) | the lesson's own step components in a centered panel, with the grammar notes | itself |
| `practice: exchanges` | the speaking exchanges | a scripted scene (tap or say the reply), wrong replies taken from the unit's other exchanges | walking up to the unit's character |
| `practice: conversation` | the speaking conversations | the lesson's conversation step (listen, a question, then play your side) | walking up |
| `practice: reading` | the lesson passages | tap-a-word reading, then two "what does this sentence mean?" checks | walking up |
| `learn` | the chapter's hand-written story phrases | the existing learn step | itself |
| `scene` | the hand-written story scene (scripted, guided or open) | as now | walking up |

Order: each unit's beats (lesson A, exchanges, lesson B, conversation, reading), then the story phrases and the story scene as the chapter's climax. Chapter 0 (Landing) has no unit and stays as it is.

Drills are sampled from the lesson (per vocab-intro: up to 3 multiple-choice, 2 translate, 2 reorder, 2 speaking), and the wrap-up links to the full lesson.

## Cast

Each unit's speaking partner becomes someone in the world:
- **Recast to existing characters:** u03 Salma, u06 Am Reda, u07 Salma, u15 Om Hassan, u17 Karim, u20 Salma. The names in their lines are changed to match.
- **New placeholder neighbors:** Mona (u02), Hoda (u04, u13, u16), Hamada the juice seller (u05, outside the airport), Nadia (u08), Tamer (u09, renamed from Youssef so he isn't confused with the cousin), Nour (u10), Amira (u11), Ustaz Adel the landlord (u12), Mariam (u14), Dina (u18, u19).

The new neighbors appear for their practice beats only; there are no hang-out chats with them yet.

## Player gender

The first-entry screen asks whether the player is a man or a woman (or neither, which keeps the masculine forms the course uses). The answer is stored in the world, sent to the conversation prompt, and used to pick feminine forms of the player's own lines. The build script derives them from a reviewed word list (عايز → عايزة, فاهم → فاهمة…) and prints every changed line for review.

## Build

`npm run build:neighborhood` (`scripts/build-neighborhood-story.ts`) writes:
- `src/lib/neighborhood/story/a1/outline.generated.json`: per unit, its beats and vocab (small; shared by server and page)
- `static/neighborhood/story/a1/<unit>.json`: the beat content, fetched when a beat opens

Generated beats play audio through the same text-to-speech path as the lessons. The hand-written story keeps its recorded clips.

## State

`story.beat` (an index into the chapter's beats) replaces `step` and `scene`; wrap-up follows the last beat. Goals stay keyed `chapter:beat`. Only conversation (live) scenes are marked from the player's words; every other beat is marked done when played (`beat-done`). Finishing a chapter marks its units done and saves all of its vocab to Review.

## Status (2026-12-19)

Built, uncommitted, on branch `neighborhood`:

- `npm run build:neighborhood` (`scripts/build-neighborhood-story.ts`) reads `content/lessons-v2/egyptian-arabic/` and `content/speaking-v2/egyptian-arabic/` and writes `src/lib/neighborhood/story/a1/outline.generated.json` plus `static/neighborhood/story/a1/<unit>.json` (about 1 MB). Each unit has 5 beats; u21 has 2 (no speaking material).
- The partner for each unit is in `story/a1/units.ts`; feminine lines are in `story/a1/feminine.ts` (all 60 match).
- Story state is `{chapter, beat, done}` plus `gender` ('m' | 'f' | 'x' | null), with the action `beat-done`. Live conversations are still marked only by the server.
- Components: `LessonBeat`, `PracticeBeat` (exchanges with TTS, conversation, reading), `GenderChoice`. The tracker shows beat progress, and the wrap-up card lists all chapter words with links to the full lessons.
- `completeChapter` saves `chapterWords(chapter)` to Review.
- To change the course content: edit the JSON, then run `npm run build:neighborhood`.
