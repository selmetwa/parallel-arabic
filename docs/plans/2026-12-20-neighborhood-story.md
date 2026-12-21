# Neighborhood story mode: "You just landed in Cairo" (framework + A1)

## Context

The Neighborhood v0 (branch `neighborhood`, uncommitted) is a free-roam 16-bit Shubra street with 3 neighbors, 4 errands and open conversations. That works for learners who already speak some Arabic, but a real beginner can't hold an open conversation. The goal is a **guided story**: the player lands in Cairo knowing no Arabic and moves through chapters, each built on 1–2 units of the existing Egyptian curriculum (`src/lib/data/curriculum-egyptian-v2.ts`, A1–C2). The help fades as they go.

This plan covers the **framework** (the machinery every chapter runs on) plus the **A1 story** (all 20 A1 units in 11 chapters). A2–C2 wait until we know whether people **finish chapter 3 and come back the next day**.

The A1 speaking lessons already exist and are already set in Cairo (`content/speaking-v2/egyptian-arabic/eg-a1-u02.json` … `u21`): model conversations, exchanges and a role-play with missions per unit. Chapters draw their phrases and goals from them, recast to our cast.

First implementation step: save this plan as `docs/plans/2026-12-20-neighborhood-story.md`.

**Decisions taken by default** (change them before approving if you want):
- Story mode is how the Neighborhood starts. Once a neighbor has been met in the story, you can still drop by and chat with them anytime with no goals ("hang out"). The 4 v0 errands are folded into chapters.
- The story is a separate path that **shares progress** with the course. Finishing a chapter marks its units done in `/lessons/structured/egyptian-arabic`. It doesn't replace the course.
- "I know some Arabic" on first entry lets the player pick any A1 chapter. A placement chat comes later.

## The A1 story (11 chapters)

| # | Chapter | Units | Place | Mode | Who |
|---|---|---|---|---|---|
| 0 | **Landing**: passport control, find your bag; learn the lifelines | (none) | Airport | Scripted | Passport officer |
| 1 | **The taxi**: agree on the fare to Shubra, count the change | u05, u06 | Taxi (scene, no walking) | Scripted | Am Reda (driver) |
| 2 | **Meeting Am Sayed**: say hello, your name, where you're from; get the keys | u02, u03 | Street | Scripted | Am Sayed |
| 3 | **Your new flat**: Am Sayed shows you around (this / that, rooms, furniture) | u12, u04 | Street, then flat (scene) | Guided | Am Sayed |
| 4 | **Breakfast at the cart**: order for you and a friend, one vs two | u15, u16 | Street | Guided | Om Hassan |
| 5 | **Stocking the fridge**: red tomatoes, big or small, colours and sizes | u08 | Street | Guided | Hagg Mahmoud |
| 6 | **Lost in Shubra**: find the language school by asking a passer-by | u13, u10 | Street | Guided | A passer-by |
| 7 | **First day at class**: classmate Salma shows family photos | u14, u07 | Street (school door, then classroom scene) | Guided | Salma |
| 8 | **Making plans**: Salma invites you out; days, times, "maybe" and "God willing" | u09, u17, u11 | Street | Guided | Salma, Om Hassan |
| 9 | **What do you do all day?** Am Sayed asks about your week | u18, u19 | Street | Guided | Am Sayed |
| 10 | **Big day: pick up Salma's cousin** at the airport, describe him, get home alone | u20, u21 | Airport, then street | Open (hints behind Help) | Salma's cousin, Am Sayed |

Chapters 0–2 are scripted, so there are no model calls: free to run, and signed-out visitors can play all three. The 10-reply signed-out allowance starts in chapter 3, which is where the sign-up gate lands. That's exactly the drop-off point we're measuring.

## Framework

### 1. Chapter definitions: `src/lib/neighborhood/chapters.ts` (replaces `errands.ts`)
```ts
interface Chapter {
  id: string; number: number; level: 'A1';
  title: string; brief: string;           // tracker copy
  units: string[];                         // curriculum topic ids, e.g. ['eg-a1-u02','eg-a1-u03']
  place: PlaceId;                          // 'airport' | 'street' | 'taxi' | 'flat' | 'classroom'
  learn: Phrase[];                         // 4–8 phrases taught first (arabic, transliteration, english, audio id)
  scenes: Scene[];                         // usually 1; ch.10 has 2
  support: Support;
  after: string[];                         // unlock order
}
type Scene =
  | { mode: 'scripted'; characterId; scenario: Scenario }          // Scenarios engine
  | { mode: 'guided' | 'open'; characterId; setting: string; goals: string[] };
interface Support { english: 'shown'|'tap'|'hidden'; translit: 'shown'|'hidden'; suggestions: 'shown'|'help'|'none'; slow: boolean }
```
- Keep the pure helpers from `errands.ts`, renamed for chapters: `markGoals`, `parseWorld`, unlock order and the "!" markers. Their tests move over.
- `WorldState` gains `story: { chapter, step: 'learn'|'scene'|'wrap', scene, done: string[] }`. It lives inside the existing `world` jsonb, so **the SQL planned for v0 needs no changes**.
- Cast additions in `cast.ts`: Am Reda, the passport officer, a passer-by, Salma, Salma's cousin, each with a persona and a voice.

### 2. Chapter runner: `src/lib/components/neighborhood/ChapterRunner.svelte`
- Runs learn, then scene(s), then wrap-up, and saves the step after each one, so leaving resumes in the same place.
- Walking places: the "!" marks who to go to. Pressing E on that neighbor starts the scene.
- Scene-only places (taxi, flat, classroom) open straight away, as a full-panel pixel backdrop with the character.

### 3. Learn step: `src/lib/components/neighborhood/LearnStep.svelte`
- For each phrase: hear it, tap to replay, then **say it** with the existing `SpeakAnswer` (`src/lib/components/games/SpeakAnswer.svelte`, which scores speech against target lines). Skipping is allowed if the mic is off.
- Ends with "Now go find Am Sayed" and a pointer on the map.

### 4. Scene modes
- **Scripted:** reuse the pure engine in `src/lib/games/room-hunt/scenarios/scenario.ts` (`createScenarioState`, `currentTurn`, `reply`, `hintedLine`, `scenarioDone`). Add a new 2D `ScriptedScene.svelte`, because `ScenarioPlayer.svelte` is tied to the 3D `RoomScene`.
  - Two small engine changes: `lineFor` takes an audio base path (today it's hard-coded to `/games/room-hunt/audio/...`), and story scenarios carry only Egyptian text. Make `Scenario.text` entries `Partial<Record<GameDialect, Entry>>` and check that `lineFor` is never called for a missing dialect.
- **Guided / open:** the existing `TalkPanel` plus `/api/neighborhood/talk`, which now takes `{ chapterId, sceneIndex }` instead of picking an errand. **The server looks up the chapter's goals, setting, support and unit target words**, never trusting the client. The prompt (`src/lib/server/neighborhood/prompt.ts`) gets the chapter's target words: "use these, and get the player to use them".
- Hang-out chats keep the current no-goal prompt.

### 5. Support settings
- `TalkPanel` / `ScriptedScene` read `Support`:
  - English shown, tap to reveal, or hidden
  - transliteration shown or hidden
  - suggested replies always shown, behind a Help button, or none
  - `slow: true` plays character audio at 0.85× (`audio.playbackRate`)
- The A1 ramp: ch. 0–4 show everything; ch. 5–9 put English behind a tap; ch. 10 puts suggestions behind Help.

### 6. Lifelines: `src/lib/neighborhood/lifelines.ts`
Five phrases are always available as a row of buttons: مش فاهم (I don't understand), بالراحة لو سمحت (slower please), تاني؟ (again?), يعني إيه…؟ (what does … mean?), بالإنجليزي؟ (in English?).
- **Scripted:** handled on the client. "Again" replays the line, "slower" replays it at 0.75×, "in English" shows the English. "I don't understand" shows the English plus a highlighted right answer. The character also says a short recorded reaction ("ماشي، تاني") in their own voice.
- **Guided / open:** sent as the player's message. A new prompt section tells the character how to react in character: slow down and simplify, repeat, say the key word in English once, explain a word. The panel shows English for that reply automatically.
- Tracked as `neighborhood_lifeline_used {phrase, chapter}`.

### 7. Places: several maps
- `src/lib/neighborhood/places.ts` is a registry of walkable maps (`street` is today's `map.ts`; new: `airport`, an arrivals hall with a passport booth, baggage belt and exit). Each map has its own NPC spots and start point, and shows only the characters its current chapter needs.
- `world.ts`: `startWorld(parent, bridge, placeId)`. Changing place calls `scene.restart({ place })` with a short fade.
- Scene-only places (taxi, flat, classroom) are pixel backdrops drawn in `sprites.ts` (`drawBackdrop(place)`), shown inside the scene panel.
- New code-drawn placeholder art: airport tiles, the 3 backdrops, and sprites for the 5 new characters (new `LOOKS` entries).

### 8. Progress, course and review
- Signed in: the step is saved through `saveTurn`/a new `saveStory` in `src/lib/server/neighborhood/store.ts`. Signed out: `local.ts`, as now.
- On chapter done (signed in), the new `POST /api/neighborhood/chapter-done`:
  - marks each unit done with the same writes as `src/routes/api/structured-lessons/start` + `complete` (`structured_lesson_progress`)
  - adds the chapter's learn phrases to the review queue the way `/api/save-word` does (check its payload when building)
  - awards XP (`awardGameXp`)
  - The client shows a wrap-up card: phrases learned, units done, "Next: Breakfast at the cart".
- First entry asks "I just landed" or "I know some Arabic (choose a chapter)".

### 9. Audio for scripted scenes and the learn step
`scripts/generate-neighborhood-audio.ts`, modelled on `scripts/generate-room-hunt-audio.ts`, voices each line with its character's voice (`cast.ts`) into `static/neighborhood/audio/{chapter}/{lineId}.mp3`. It also voices the lifeline reactions per character. It's run once per content batch and committed, so scripted chapters never touch the TTS quota.

### 10. Measurement (PostHog)
- `neighborhood_chapter_started {chapter, resumed}`, `neighborhood_learn_done`, `neighborhood_scene_done {chapter, mode, hints, lifelines}`, `neighborhood_chapter_done {chapter, minutes}`, `neighborhood_lifeline_used`, plus the existing gate events.
- **Success bar:** at least 40% of chapter-0 starters finish chapter 3, and at least 25% of chapter-3 finishers come back the next day. Afterwards, add a saved funnel insight in PostHog.

## Content (written by Claude, in the existing format and transliteration rules)
- `src/lib/neighborhood/story/a1/ch00-landing.ts` … `ch10-big-day.ts`: phrases, scenes, goals, settings. Scripted chapters also get a `.json` of Egyptian lines (same shape as `cafe.json`).
- Each chapter is built from its units' speaking JSON: target words, conversations and the role-play's missions, recast to the story cast and places.
- Egyptian only. The other dialects' street and story come later.

## Files

New: `chapters.ts`, `places.ts`, `lifelines.ts`, `story/a1/*` (in `src/lib/neighborhood/`); `ChapterRunner.svelte`, `LearnStep.svelte`, `ScriptedScene.svelte`, `ChapterWrap.svelte` (in `src/lib/components/neighborhood/`); `src/routes/api/neighborhood/chapter-done/+server.ts`; `scripts/generate-neighborhood-audio.ts`; `static/neighborhood/audio/`.

Changed: `errands.ts` (folded into `chapters.ts`), `cast.ts`, `map.ts` (becomes the `street` entry in `places.ts`), `sprites.ts`, `world.ts`, `bridge.ts` (place and target), `TalkPanel.svelte`, `ErrandTracker.svelte` (becomes a chapter tracker), `src/routes/neighborhood/+page.svelte` and `+page.server.ts`, `src/routes/api/neighborhood/talk/+server.ts`, `src/lib/server/neighborhood/prompt.ts` and `store.ts`, `src/lib/games/room-hunt/scenarios/scenario.ts` (audio base path, partial dialect text) and its test.

Still pending from v0, and still needing your OK: write `docs/sql/2026-12-19-neighborhood.sql` (`neighborhood_state`, `neighborhood_memory`) and apply it to the production Supabase database. Until then, signed-in story progress resets on reload.

## Verification
- **Vitest:**
  - chapter unlock order and resume step
  - `markGoals`/`parseWorld` with the story field
  - every chapter's units exist in the curriculum
  - every scripted scenario can be finished, every line has Egyptian text, every `audio id` has a file
  - lifeline handling in scripted mode
  - street and airport maps: every NPC spot can be reached (extend `map.test.ts` to every place)
  - the scenario engine tests still pass with the audio base path
- `svelte-check` shows no new errors; svelte-autofixer is clean on every new or changed `.svelte` file.
- Talk endpoint: curl a guided chapter turn and a lifeline turn on the dev server. Goals tick only from the player's own words, and the reply to "slower" is shorter and simpler.
- Production build: Phaser is still only in the Neighborhood chunk.
- **Play-through by you** (no screenshots on my side):
  - signed out: chapters 0–3 in a fresh private window, then the gate
  - signed in: resume mid-chapter after a reload (after the SQL), then confirm the units show as done in the course and the phrases appear in Review
  - mobile: the joystick and the scene panel

## Order of work (all phases without check-ins)
1. `chapters.ts` with the story state, fold in the errands, update tests.
2. Places: the map registry, scene restart, airport map, backdrops, new character placeholders.
3. Chapter runner, learn step and wrap-up card; tracker turned into a chapter tracker; first-entry choice.
4. Scripted scenes: engine tweaks, `ScriptedScene.svelte`, lifelines in both modes, support settings.
5. Talk endpoint and prompt take chapters; `chapter-done` endpoint (course and review).
6. Write the A1 content (ch. 0–10), generate audio, commit the clips.
7. Analytics events, full test pass, build check, hand over for your play-through.

## Later
A2–C2 chapters and new parts of the city (market, metro, doctor, government office, a wedding), the placement chat, and stories in other dialects.

## Status (2026-12-19)

Built: phases 1–7, except the SQL. Changes from the plan:
- Story moves go through `POST /api/neighborhood/progress` (`start`, `skip`, `scripted-done`, `advance`; the logic is `applyAction` in `chapters.ts`, shared with the browser for signed-out players). Finishing a chapter writes `structured_lesson_progress` for its units and adds its phrases to `saved_word`, the same rows `/api/structured-lessons/complete` and `/api/save-word` write. This replaces the separate `chapter-done` endpoint.
- The scenario engine wasn't changed beyond `Pick<Scenario, 'turns'>`. Story scripts have their own audio paths (`src/lib/neighborhood/audio.ts`), so `lineFor` is untouched.
- Until `docs/sql/2026-12-19-neighborhood.sql` runs, signed-in players are handled like signed-out ones: the browser keeps their world and memories, and the course and review writes still happen.
- Audio: 131 clips in `static/neighborhood/audio/` (1 MB). Re-record with `npm run generate:neighborhood-audio`. `audio.test.ts` fails if a clip is missing.
- Om Hassan and Salma still share the Hoda voice.
