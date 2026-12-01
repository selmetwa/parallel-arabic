# Learning shorts: render pipeline, /watch feed, embeds on SEO pages

## Context
We want vertical 20–40s learning videos generated from data the app already has. The approach is the one in salahadawi.com's Remotion pipeline: JSON specs go in, one template per format renders them, and the MP4s are build artifacts. The videos are used in two places:
1. **/watch**, a swipeable in-app feed of our own clips. Each clip has a "Learn this" button, and watching counts toward the streak.
2. **Public SEO pages.** The matching short is embedded on `/[dialect]/phrases/[phrase]` and `/how-to-say/[slug]`, with VideoObject JSON-LD.

The same files go to YouTube, TikTok and Instagram later (out of scope here). When execution starts, the first step is copying this plan to `docs/plans/learning-shorts.md` in the repo.

## Decisions (defaults; push back on any of them)
- **Where Remotion lives:** `~/Projects/pa-videos/shorts/`, outside the app. Its React dependencies never enter the app's package.json.
- **v1 formats (~346 clips):**
  - `phrase`: 175 clips, one for each file in `src/lib/data/phrases/<dialect>/<slug>.json`. Each shows the phrase, its literal meaning and up to 2 variants.
  - `compare`: 27 clips, one for each entry in `src/lib/data/dialect-match/sets.json`. One English word, then each dialect's form in turn.
  - `root`: 144 clips, one for each entry in `src/lib/data/daily-root/roots.json`. The root letters, then 4–6 derived words with the root letters highlighted.
  - `src/lib/data/dialect-words/words.json` (1,671 groups) is deferred. Its coverage hasn't been checked and its `audioUrl` values are null.
- **Highlighting:** each line is shown in time with its own audio clip. Word-by-word karaoke is a later phase, because Nur's TTS doesn't return word timings.
- **Hosting:** a new public Supabase Storage bucket `shorts`. I create it through the Supabase MCP, which can now write, after confirming with you. The upload script also creates it if it's missing.
  - `shorts/web/<id>.mp4` and `shorts/poster/<id>.jpg` are for the app.
  - `shorts/master/<id>.mp4` holds the full-quality copies, so you can download them from any device.
  - That's about 1 GB of web copies plus about 3 GB of masters, which fits easily in Supabase Pro.
  - A local copy also goes to the Desktop (A2b). The videos don't go in `static/`, because about 350 MP4s would add hundreds of MB to git. The existing `video` bucket is private and its contents are unknown, so it's left alone.
- **Feed:** a new `/watch` route. The existing `/videos-new` (third-party YouTube shorts, Egyptian only, linked from `/explore`) stays as it is. I'll mention whether to retire it once /watch ships.
- **Gating:** /watch requires a login. Free users get the same cap as `/videos-new` (`FREE_SHORTS_LIMIT = 5`), reusing `/api/track-short-view` and `user.total_shorts_viewed`. Embeds on the SEO pages are public.
- **Streak:** `/api/activity` also accepts `kind: 'watch'` and calls `logActivity` plus `touchStreak`. `activity_event.kind` has no CHECK constraint (verified on the live DB), so no DDL is needed. Watching doesn't become a separate daily-goal kind.

## Part A: pipeline

### A1. Spec and audio builder (app repo)
`scripts/shorts/build.ts` runs through vite-node with relative imports and dotenv `.env.local`, like `scripts/generate-room-hunt-audio.ts`.
- It reads the three data sources and writes `$PA_VIDEOS_DIR/shorts/public/specs/<id>.json`. Ids look like `phrase-egyptian-arabic-coffee`, `compare-what` and `root-ktb`.
- **Spec shape:**
  ```ts
  {
    id, kind, dialect?, title,
    lines: [{ arabic, translit, english, note?, audio, frames }],
    learnHref
  }
  ```
  - `learnHref` for `phrase` is `/{dialect}/phrases/{slug}`.
  - For `compare` it is the matching `/how-to-say/{slug}`, found with `getDialectWordGroup` by English text. If none matches, it falls back to `/learn/game`.
  - For `root` it is `/dictionary/{dialect}`.
- **Audio:** for each line, run `spellForSpeech(text, dialect)` from `src/lib/utils/speech-spelling.ts`, then call TTS directly the way the existing scripts do. That means EESI/Nur via `nurVoiceFor` when `NUR_ENABLED`, otherwise ElevenLabs via `getVoiceConfig`.
  - Before writing, check that `tts.ts`'s `synthesizeSpeech` can be imported without `$env`. If it can't, copy the small `nurSpeech` and `elevenLabsSpeech` bodies, as `generate-variety-audio.ts` does.
  - Root clips use the Fusha or default voice for the derived words.
  - Each clip is trimmed with ffmpeg `silenceremove`. Its length comes from `ffprobe` and is stored as `frames = ceil(sec*30) + 12` frames of padding.
  - Existing mp3s are skipped unless `--regenerate` is passed.
- **Flags:** `--kind phrase|compare|root` and `--dialect x`. Also add a `package.json` script `shorts:build`.

### A2. Remotion project (`~/Projects/pa-videos/shorts/`)
- `npm init` with exact-pinned `remotion` and `@remotion/cli`, plus `react`/`react-dom`.
- `src/Root.tsx` reads `public/specs/*.json` (a generated `specs/index.json` lists the ids) and registers one `<Composition id={spec.id} width={1080} height={1920} fps={30}>` per spec. `durationInFrames` is intro + the sum of `lines[].frames` + outro.
- **Shared pieces:** a `Frame` layout with brand colors from the app's tile palette (`tailwind.config.js`), the app font ReadexPro (copied from `static/fonts`), and Arabic text set `dir="rtl"`. There's also an intro title card (~1s) and an outro (~1.5s) showing "parallel-arabic.com".
- **Templates:**
  - `PhraseShort`: the phrase, then its literal meaning, then the variants, each in a `<Sequence>` with its `<Audio>`.
  - `CompareShort`: the English word, then one dialect card per line with its name and flag.
  - `RootShort`: three root letters, then each word with its root letters colored. A `highlightRoot(word, rootLetters)` helper skips tashkeel when matching.
- **Copy rule:** no "AI" anywhere in the on-screen text.
- **`scripts/render-all.mjs`:**
  - Renders with `npx remotion render <id> out/<id>.mp4 --concurrency=1 --port=3340 --browser-executable=<system Chrome>`. These are the post's fixes for renders hanging.
  - Also renders `npx remotion still <id> out/<id>.jpg --frame=<mid-first-line>`, which becomes the poster and doubles as a QA image.
  - Skips ids that already have an MP4 unless `--force` is passed.
  - Writes two encodes per clip:
    - **Master** `out/master/<id>.mp4`: H.264, CRF 18, AAC 192k, 1080×1920 at 30fps. It's for social uploads, where Instagram and TikTok re-compress the file, so a cleaner source looks better.
    - **Web** `out/web/<id>.mp4`: CRF ~28, under 3 MB. This is the copy the app plays.
    - Both encodes are uploaded to Supabase (see A3).

### A2b. Social export folder (local)
`scripts/export-social.mjs` in pa-videos copies the masters to `~/Desktop/parallel-arabic-shorts/<kind>/<dialect>/<id>.mp4`. This is next to the existing `~/Desktop/parallel-arabic-instagram/` folder.
- Each video gets a `<id>.txt` caption: a hook line, the Arabic, the transliteration and English, "Learn more at parallel-arabic.com", and 5–8 hashtags such as #learnarabic and #egyptianarabic. Captions are built from the spec, with no "AI" in the copy.
- The poster `.jpg` is copied alongside for use as a cover.
- It also writes an `index.csv` (id, kind, dialect, title, file, caption, posted=blank) that can be used as a posting tracker.
- To upload, AirDrop or sync a dialect folder to the phone and post. Each caption sits next to its video, ready to paste.
- The masters stay in `pa-videos/shorts/out/master/` too. The folder is gitignored and every file can be rebuilt from the specs.

### A3. Upload and manifest (app repo)
`scripts/shorts/upload.ts`:
- Creates the public bucket `shorts` if it's missing.
- Uploads with `upsert` and a long cache-control:
  - `out/web/<id>.mp4` → `web/<id>.mp4`
  - `out/master/<id>.mp4` → `master/<id>.mp4`
  - the poster `.jpg` → `poster/<id>.jpg`
- Adds a `masterUrl` column to the Desktop `index.csv`, so any video can be downloaded straight from its link.
- Writes `src/lib/data/shorts/manifest.json`, which is committed:
  ```ts
  [{ id, kind, dialect, title, src, poster, durationSec, learnHref, phraseSlug?, howToSaySlug? }]
  ```
- `src/lib/data/shorts/index.ts` provides `shortsFeed(dialect)`, `shortForPhrase(dialect, slug)` and `shortForHowToSay(slug)`, plus a `shortVideoObject(short, pageUrl)` helper modeled on `demoVideoObject` in `src/lib/constants/demos.ts:424`, without clips.

## Part B: /watch feed (app)
- **`src/routes/watch/+page.server.ts`:**
  - Requires a session, redirecting to `/login?redirect=/watch` otherwise.
  - The dialect comes from `data.targetDialect` in the layout.
  - Ordering puts the user's dialect's `phrase` clips first, then `root`, then `compare`, interleaved. It's deterministic but shuffled by a daily seed.
  - Returns the same free-cap fields as `src/routes/videos-new/+page.server.ts`.
- **`src/routes/watch/+page.svelte` (Svelte 5):**
  - A full-height `scroll-snap-type: y mandatory` list. An `IntersectionObserver` plays the visible `<video playsinline muted>` and pauses the rest. Tapping toggles sound, and sound stays on after the first tap.
  - Only the current clip and its neighbours use `preload="auto"`. The rest use `preload="none"` with `poster`.
  - The overlay has the title and a "Learn this" button linking to `learnHref`.
  - After 80% of a clip has played (once per clip):
    - `POST /api/activity {kind:'watch'}`
    - `POST /api/track-short-view {count:1}` for free users, then the paywall overlay at the cap, using the same pattern as `/videos-new`.
  - Check `/api/track-short-view` before reusing it, since it uses the old `locals.auth.validate()`. Switch it to `safeGetSession` if needed.
  - Hide `aside.tracker` and other overlays on this route only if they cover the video.
- **`src/routes/api/activity/+server.ts`:** accept `'game' | 'watch'`. For `watch`, run `logActivity` and `touchStreak` (`src/lib/helpers/track-activity.ts:346`). Add `'watch'` to `LoggedActivity` in `src/lib/server/activity.ts`.
- **Navigation:**
  - Add `{ label: 'Watch', href: '/watch', icon: '▶️' }` to the Practice section in `src/lib/constants/nav.ts`.
  - Add a card on `/explore` next to the existing shorts link.
  - Add `/watch` to the noindex list in `src/lib/utils/seo.ts` next to `/videos-new` (line ~236), since it's behind a login.

## Part C: embeds on SEO pages
- **`src/routes/[dialect=dialect]/phrases/[phrase]/+page.server.ts`:** add `short: shortForPhrase(dialect, phrase.slug)`. Also return `structuredData` that adds `shortVideoObject` to the page's existing graph. First check what `resolveStructuredData` emits today for this path, so it isn't dropped.
- **`.../+page.svelte`:** between the `<h1>` and the hero section, add a `<ShortEmbed {short} />`. That's a new `src/lib/components/ShortEmbed.svelte`: a 9:16 `<video controls playsinline preload="none" poster>` at `max-w-xs mx-auto`. Nothing renders when there's no short.
- **`src/routes/how-to-say/[slug]/+page.server.ts` and `+page.svelte`:** the same, using `shortForHowToSay(slug)`, placed after the summary paragraph. ISR keeps working because the manifest is a static import.
- These are inside the prerendered and ISR pages, so the build reads the manifest. Nothing is fetched at runtime.

## Execution order
1. A1 builder → test on `--kind phrase --dialect egyptian-arabic`.
2. A2 Remotion → render 3 test clips (one per kind) and review the stills and MP4s.
3. Full batch: build, render, export to the Desktop folder, and upload all ~346 → manifest committed.
4. Part C embeds (smallest app change, public) → Part B /watch.
5. Branch `learning-shorts` off master, one PR into master (stacked PRs don't deploy).

## Verification
- `remotion still` for each id has no missing audio, Arabic that's joined with tashkeel, and no text overflow. Look through all the posters (render a contact sheet with ffmpeg `tile`).
- Spot-check 1 MP4 per kind and dialect for audio sync.
- `npm run check` reports no new type errors, and `vitest` covers `highlightRoot`, the manifest lookups and `/api/activity` accepting `watch`.
- Dev server checks:
  - /watch scrolls and snaps, and autoplay works on mobile Safari (muted first).
  - "Learn this" goes to the correct page.
  - After watching, an `activity_event` row with `kind='watch'` exists (read-only SQL), and the streak goes up on a fresh day.
  - Free users hit the paywall after 5 clips.
- `/egyptian-arabic/phrases/coffee` and a matching `/how-to-say/what` show the video. Validate the JSON-LD with Google's Rich Results Test after deploy. The user does the visual check, not me with browser tools.

## As built (2026-11-29): where the build differs from the plan
- **Clip length:** 13–17s, not 20–40s. Phrase lines play twice and compare and root lines play once. Timings are in `pa-videos/shorts/src/timing.ts`.
- **File sizes:** masters are about 1.5 MB and web copies (720×1280) about 300 KB, far below the plan's estimate. The whole bucket is well under 1 GB.
- **Embed placement:** on phrase pages the video sits *below* the hero card, so the phrase itself stays first on mobile. On how-to-say pages it sits below the dialect cards.
- **Compare clips:** no flags (Levantine and Gulf span several countries). Only 5 of the 27 sets have a how-to-say page; the rest link to the dialect-match game.
- **TTS:** Nur first, then ElevenLabs if a Nur request fails. The build lists any clips that fell back, so they can be redone with `--regenerate`. `EESI_API_KEY` is now in `.env.local`.
- **`/api/track-short-view`** still uses the `locals.auth.validate()` shim, which returns a user without `total_shorts_viewed`, so its `limitReached` is unreliable. /watch counts views down on the page from the number known at load, and only uses the endpoint to increment.

## Re-running
```
# app repo
npm run shorts:build [-- --kind phrase --dialect levantine]   # specs + audio into pa-videos/shorts/public
# pa-videos/shorts
npm run render            # out/master, out/web, out/poster (skips existing; --force to redo)
npm run export            # ~/Desktop/parallel-arabic-shorts/<kind>/<dialect>/ with captions
                          # + <id>.youtube.txt, and ~/Desktop/youtube-shorts/: 001-<id>.mp4/.txt in posting order + youtube.csv (2/day; 'uploaded' kept)
# app repo
npm run shorts:upload     # bucket `shorts` + src/lib/data/shorts/manifest.json + Desktop index.csv
```
Preview a template with `npm run studio` in pa-videos/shorts.
