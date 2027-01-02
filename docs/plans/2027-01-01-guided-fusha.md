# Guided speaking lessons in Fusha, A1–B2 (79 lessons)

Branch `guided-fusha`. Format, writing rules and lessons learned: `2026-12-30-handover-guided-levantine.md`.

## Decisions (user, 2027-01-01)
- Write, record, check and wire up everything from A1 to B2 without stopping to check in.
- Voices: Sara teaches, Hazem is the male partner, Leen the female partner. Tutor is Aoede, in English.
- Natural spoken Fusha: case endings are dropped and written with a sukun (بِخَيْرْ, السَّلَامَةْ). Vowels that carry meaning stay: haluka/haluki, anta/anti, verb endings such as katabtu/katabta.
- Transliteration follows the Fusha reading lessons (ḥ, ā, ʿ, kh, sh).
- Budget: ElevenLabs about 35–50k credits (stop at 40,000 left), Google within the free 1M a month, Gemini checks at most $5 in total.
- Not approved yet: uploading clips to the bucket, pushing, opening a PR, merging.

## Sources
- Vocabulary: the Fusha reading lessons, `structured_lesson/fusha-v2/<id>.json`.
- Fusha has no older speaking course, so `content/speaking-v2/fusha/<id>.json` holds only the role-play brief.

## In the app
- A lesson with a guided script but no written speaking lesson opens from the regular lesson's title and level plus the guided steps (`guidedOnlyLesson`), and counts as existing (`existingSpeakingLessons`), both in `src/lib/server/guided-lessons.ts`.
- `GUIDED_LESSONS.fusha` turns on the speaking tab, the onboarding taste, the trial offer and Home's next lesson. Setting `GUIDED_OPEN` to false hides Fusha speaking completely: it has no older lessons to fall back on.
- The role-play prompt asks for simple spoken Fusha. For every other dialect it still says "never Modern Standard Arabic".
- Fusha demo added to `/speak-arabic-with-ai` and the home page. Its clips come from the bucket, so upload before deploying.

## Spelling rules for the voice (`fushaEndings` in `speech-spelling.ts`)
They also apply to Fusha audio elsewhere in the app, through `/api/text-to-speech` and the game audio. Changing one changes clip ids.

## Status (2027-01-01)
- [x] All 79 lessons written, recorded and machine-checked (8,700 clips, 121 MB)
- [x] The app's speech recognition accepts 1,173 of the 1,176 native answers. Misses: khamsūn and tisʿūn (A1 unit 6) lose their ending, and ḥajj (B1 unit 7), re-recorded since.
- [x] App wiring, tests
- [ ] A fluent Fusha reader reviews the Arabic
- [ ] Try a lesson on a phone
- [ ] Upload clips (`npm run upload:guided`), then commit, PR, merge
