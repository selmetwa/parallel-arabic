# The Neighborhood: a walkable 16-bit Cairo street (v0)

## Context

Games are the top organic page (623 clicks / 3 months), but players don't stick: they average about 1.5 rounds, and 93% of hub visitors never come back on another day. Only the daily games bring people back (Daily Root 28%, Today 14%). The moonshot is a world that remembers you: a 16-bit pixel-art Cairo street you walk around (WASD / arrow keys, touch on mobile), where characters talk with you in Egyptian Arabic, run errands with you and **remember you between visits**. It gets its own tab in the main nav.

v0 has to answer one question: **do people come back to the world on day 2 and day 7?** So the scope is one street, 3 characters and 4 errands, in Egyptian only, in about 3–4 weeks.

First implementation step: copy this plan to `docs/plans/2026-12-19-neighborhood.md` (plans live in the repo).

## What the player does

1. Opens **Neighborhood** from the sidebar. A pixel-art street loads with the player character outside a building.
2. Walks with WASD / arrows (desktop) or an on-screen joystick (mobile). Walking up to a character shows "E / tap to talk".
3. Talking opens an HTML conversation panel over the canvas. The character speaks: Arabic text with tashkeel and transliteration (existing stores), voiced by TTS. The player answers by **tapping one of 3 suggested replies or speaking**. No typing Arabic (game rule).
4. Errands appear as goals in the panel ("Get your keys from the doorman", "Buy bread and cheese"). They're checked off when the model reports the goal was said in Arabic.
5. On leaving a conversation, the character stores a few facts about the player. On the next visit, they bring them up ("Did your sister like the cheese?").

## Cast and errands (Egyptian, written by Claude in the existing content format)

| Character | Place | Errands |
|---|---|---|
| **Am Sayed**, the bawwab (doorman) | building entrance | 1. Introduce yourself and get your keys (name, which floor). 4. He asks you to fetch him tea from the café cart, which needs memory and a second character. |
| **Hagg Mahmoud**, the grocer | beqala (corner shop) | 2. Buy a short shopping list, ask prices, count money. |
| **Om Hassan**, ful and taameya cart | street cart | 3. Order breakfast for yourself and a friend. Also the tea for errand 4. |

Each character has a persona sheet (age, manner, catchphrases, what they gossip about), a level-aware speaking style and an opening line per visit state (first visit, returning, mid-errand).

## Approach

### Engine: Phaser 3, lazy-loaded only on this route
- `npm i phaser`. Import it dynamically in `onMount` so the ~1 MB bundle never touches other pages.
- Map built in **Tiled** (JSON tilemap, 32×32 tiles drawn at 16-bit detail), with collision and object layers. Characters and triggers sit on the object layer.
- Arcade physics for movement and collision, camera follow, 4-direction walk and idle sprite animations.
- Controls: keyboard (WASD, arrows, E to interact, Esc to close). Mobile: virtual joystick and a talk button. Input pauses while the conversation panel is open.
- The Svelte page owns all UI. Phaser only renders the world and emits events (`near:<id>`, `talk:<id>`) through a small typed bridge.

### Art (16-bit)
- Start with CC0 placeholder tiles (Kenney RPG Urban Pack / Tiny Town) so the code isn't blocked on art.
- Custom Cairo pieces in parallel: building façade with balconies and mashrabiya, the beqala, the ful cart, a kiosk, a minaret in the background, plus sprite sheets for the 3 characters and the player. This is commissioned or generated and then hand-cleaned. That's the user's call.
- **Arabic text is never baked into pixels**, except short shop-sign art. All readable Arabic is HTML over the canvas.

### Conversations: a new endpoint built from tutor-chat's parts
- `POST /api/neighborhood/talk`: `{ characterId, errandIds, conversation, message }` → `{ arabic, english, transliteration, missionsDone, suggestions[3] }`.
- Reuse, don't fork:
  - `getDialectSystemInstruction` (`src/lib/data/dialect-rules-v2`)
  - `createTutorReplySchema({ missions: true })` (`src/lib/utils/gemini-schemas.ts`), extended with `suggestions`
  - `generateContentWithRetry`, `parseJsonFromGeminiResponse`, `createGeminiClient`
  - the mission prompt block and `missionsDone` filtering from `src/routes/api/tutor-chat/+server.ts`
  - `normalizeCefrLevel` / `LEVEL_GUIDANCE`, exported from tutor-chat into a shared `src/lib/server/tutor-level.ts` rather than copied
- The persona and the character's remembered facts are prepended to the system prompt. Config uses `config`, not `generationConfig` (known Gemini bug). Keep the schema small to avoid the "too many states" 400.
- Speech: reuse `/api/speech-to-text` the way `src/lib/components/lesson-v2/LessonTutorStep.svelte` does. That component's mission list and message view (`ConversationMessageView`, `AudioButton`, `speakArabic`) are the model for the new panel.
- TTS: reuse `/api/text-to-speech` with a new `context: 'neighborhood'`. Check whether it can take a voice per character. If not, add a `voice` param, since 3 characters sharing one voice breaks the illusion.

### Memory
- `POST /api/neighborhood/remember`: after a conversation closes, one small Gemini call extracts at most 5 short facts (same pattern as `src/routes/api/tutor-summarize/+server.ts`) and merges them into that character's memory. Newest first, capped at about 12 facts.
- The cross-character errand (tea for the bawwab) runs through a tiny shared event log: "player promised Am Sayed tea". Every character's prompt sees the last 3 events. This is the seed of gossip.

### Data (new SQL, needs explicit confirmation before writing or applying)
`docs/sql/2026-12-19-neighborhood.sql`, following the `quest_claim` pattern (service role, RLS on):
- `neighborhood_state(user_id, dialect, errands_done jsonb, events jsonb, last_visit_at, visits, primary key (user_id, dialect))`
- `neighborhood_memory(user_id, dialect, character_id, facts jsonb, last_talk_at, talks, primary key (user_id, dialect, character_id))`

Apply with the Supabase MCP only after the user okays it. It's the prod DB.

### Access and cost
- Signed out: walk around freely, plus **one free conversation**. Memory lives in localStorage for that visit. The sign-up gate appears when the conversation ends: "Am Sayed will remember you if you make an account." Track it with the existing `game_signup_clicked` / `game_account_created` flow (`src/lib/games/signup-source.ts`).
- Signed in, free: a few conversations a day, via `createRoundGate('neighborhood', …)` (`src/lib/games/free-rounds.svelte.ts`) with an `OWN_ALLOWANCE` entry in `src/lib/games/free-rounds.ts`. Subscribers get unlimited.
- The daily cap doubles as a return hook: "Om Hassan opens again tomorrow."

### Nav and copy
- Add `{ label: 'Neighborhood', href: '/neighborhood', icon: '🏘️' }` to the Main group in `src/lib/constants/nav.ts`.
- Copy says "talk with the neighbors" or "they'll remember you", never "AI".

## Files

New:
- `src/routes/neighborhood/+page.svelte`, `+page.server.ts` (loads the user's state and memory, dialect, access)
- `src/lib/neighborhood/world.ts` (Phaser scene: map, player, NPCs, proximity), `controls.ts` (keys and joystick), `bridge.ts` (typed events)
- `src/lib/neighborhood/cast.ts` (persona sheets), `errands.ts` (errand definitions and unlock order), `memory.ts` (fact merge and cap, pure and unit-tested)
- `src/lib/components/neighborhood/TalkPanel.svelte`, `ErrandTracker.svelte`
- `src/routes/api/neighborhood/talk/+server.ts`, `remember/+server.ts`
- `src/lib/server/tutor-level.ts` (shared level guidance)
- `static/neighborhood/` (tilesets, `street.json` Tiled map, sprite sheets, LICENSE.txt)
- `docs/sql/2026-12-19-neighborhood.sql` (after confirmation)

Changed: `src/lib/constants/nav.ts`, `src/routes/api/tutor-chat/+server.ts` (import the shared level code), `src/lib/games/free-rounds.ts`, `src/routes/api/text-to-speech/+server.ts` (context and maybe voice), `package.json`.

## Measurement (PostHog)
Events: `neighborhood_entered`, `neighborhood_talk_started {character}`, `neighborhood_errand_done {errand}`, `neighborhood_gate_shown`, `neighborhood_left {seconds}`.
Success bar after 2–3 weeks: **day-2 return ≥ 20%** (beats every game except Daily Root), and at least half of first-time visitors start a conversation.

## Verification
- `npm run check` with no new type errors. Pass `className=""` on any new `SaveButton`.
- Vitest: `memory.ts` (merge, cap, dedupe), errand unlock order, the `missionsDone` filter on the talk endpoint, with Gemini mocked.
- Run every new `.svelte` file through svelte-autofixer until it's clean.
- `npm run dev` → `/neighborhood`: walk with WASD and arrows, hit walls, talk to each character, finish all 4 errands, reload and confirm the characters remember you, test the mobile joystick. **The user does the visual check** (no browser screenshots on my side).
- Confirm the PostHog events arrive with the expected properties.
- Bundle check: Phaser is absent from the `/` and `/learn/game` chunks.

## Order of work (about 3–4 weeks, all phases without check-ins)
1. Engine shell: Phaser scene, placeholder Tiled map, player movement, collisions, camera, joystick, nav item.
2. NPCs on the map, proximity prompt, the Svelte/Phaser bridge, TalkPanel opening and closing.
3. Talk endpoint with personas, missions and suggestions, plus speech and TTS in the panel.
4. Cast and errand content (Egyptian), errand tracker, end-of-errand celebration and XP (`awardGameXp`).
5. SQL (after confirmation), the remember endpoint, memory in prompts, the shared event log, the cross-character errand.
6. Gates, signed-out flow, daily cap, analytics events.
7. Swap in the custom 16-bit Cairo art as it lands, then polish.

## Later (not v0)
More streets and characters, real gossip between characters, things that happen while you're away plus push notifications, other dialect cities (Amman, Riyadh) with their own casts, relationship levels.
