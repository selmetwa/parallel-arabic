# iOS: home-screen widget, more haptics, working push

One App Store build carries the native parts. The web parts go live on deploy, since the
app loads the live site (`capacitor.config.ts` → `server.url`), and must no-op on older
binaries that lack a plugin (same pattern as `src/lib/helpers/haptics.ts`).

## 1. Word of the day content (web + DB)

`word_of_the_day` exists but is unusable: 400 rows (100 each egyptian / levantine / darija /
fusha), `display_date` 2026-03-29 → 2026-07-06 (ran out in July), no Iraqi/Khaleeji/Saudi,
all `example_*` empty, Darija transliteration blank, rows are phrases/sentences with
plurals in brackets and niche words.

**As built:** nothing on the site shows the table any more (`WordOfTheDay.svelte` is
imported on the home page but never rendered), so the widget doesn't use it and the
database is unchanged. Instead:

- Word lists are text files in the repo, `src/lib/server/word-of-the-day/<dialect>.txt`
  (`arabic | transliteration | english`, in `## topic` sections, easiest first), written by
  Claude: ~380 everyday words for each of the 7 dialects. The Egyptian frequency list was
  mostly function words ("from", "in", "oh"), so it wasn't used. Darija needs a native review.
- The loader takes one word from each topic in turn, so the days mix topics.
- Rotation, not dates: day number (learner's timezone) mod list length, skipping words
  already in the learner's deck (`saved_word`). Never runs out.
- Learners with no `target_dialect` get Egyptian.
- The old table, `/api/word-of-the-day`, `/api/save-word-of-the-day` and
  `WordOfTheDay.svelte` are left as they are (dead code, not removed here).

## 2. Haptics (web only)

Extend `src/lib/helpers/haptics.ts`. Rule: only good results and selections; never on a
mistake (no warning/error buzz). No in-app toggle: iOS System Haptics already turns them off.

| When | Call |
|---|---|
| Right answer | `hapticTap()`, light impact (exists) |
| Wrong answer | nothing |
| Picking a tile/choice, flashcard flip | new `hapticSelect()`, `selectionChanged` |
| Review rating | Hard/Good/Easy → `hapticTap()`; Again → nothing |
| Lesson/game/round finished | `hapticSuccess()` (exists) |
| Level up, daily quest reward | new `hapticCelebrate()`: heavy impact, then success |

**As built:** no streak-up haptic. The client never hears that the streak went up (it's
worked out on the server), so the celebrate buzz is on level-ups and the quest reward.

Call sites to add: review card ratings and flip, game tile/choice pickers, lesson-player
choice exercises, XP/level-up toast, streak update, quest completion
(`today-quests.svelte.ts` already imports haptics).

## 3. Push notifications

State: `push_device` has 0 rows ever. APNS_KEY / APNS_KEY_ID set in Vercel prod; crons
scheduled; AppDelegate forwards the token; `aps-environment` entitlement and the push pod
are present. So registration fails on the device, before `/api/push/register`.

Diagnose:
- PostHog events `push_permission_checked` → `push_permission_answered` →
  `push_registration_failed` / `push_token_saved` (status). The last one seen gives the cause.
- Likely: installed binary predates the push plugin (`pushPermission()` → 'unavailable',
  prompt never shows). Otherwise: Push capability not enabled on the App ID, or a 401 on save.

Fix (web):
- Settings row in profile: shows reminder state; "Turn on" when not asked yet; link to iOS
  Settings when denied (today a dismissed prompt has no way back).
- Admin "Send me a test notification": pushes to the admin's devices and shows APNs status
  and reason (`BadDeviceToken`, `TopicDisallowed`, …).

Fix (native):
- `capacitor.config.ts`: `plugins.PushNotifications.presentationOptions = ['badge', 'sound', 'alert']`
  so notifications show while the app is open.
- Apple Developer: Push Notifications enabled on `com.parallelarabic.app`.

## 4. Widget (native)

- Xcode: new Widget Extension target (SwiftUI, WidgetKit), small + medium.
  - Small: streak count + flame, Arabic word below.
  - Medium: streak left; Arabic (tashkeel), transliteration, English right.
  - Streak state computed in the widget from last activity date: done today / at risk / broken.
- App Group `group.com.parallelarabic.app` on app and widget.
- Small Capacitor plugin (in the iOS project): `setWidgetData(json)` writes to the App
  Group's UserDefaults and calls `WidgetCenter.shared.reloadAllTimelines()`.
- Web: on app open and after study, send `{ streak, lastActivityDate, timezone, words: next 7 }`
  from a new `/api/widget` endpoint (rotation from section 1). Guard for old binaries.
- Timeline: one entry per midnight for the 7 words; after that, keep the last word.
- Tap opens the app (default widget URL, no deep link).

## Order

1. Web, deploys straight away: haptics, push settings row, admin test push, word-of-the-day
   rotation + content, `/api/widget`.
2. Native: `presentationOptions`, widget extension, App Group, widget-data plugin,
   `npx cap sync`, confirm push + haptics pods in the build.
3. TestFlight: run the test push, add the widget, check haptics. Then App Store.

## Check

- `push_device` gets a row after allowing notifications on the new build; test push arrives
  (also with the app open).
- Widget shows the right streak state and changes word at midnight without opening the app.
- Haptics felt at each call site above; nothing on wrong answers.
