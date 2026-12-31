# Guided speaking lessons

A voice tutor leads the whole speaking lesson. The learner taps Start once, then only listens and talks. Replaces the tap-through speaking lessons unit by unit; a unit without a guided script keeps the old player.

## Decisions (from user, 2026-12-29)
1. Replaces the current speaking lessons (no separate mode).
2. No named character or face: a voice with a simple animation (speaking / listening / thinking).
3. The tutor speaks English at every level (changed 2026-12-30; B2 and up was going to be Arabic then English).
4. Pilot first: Egyptian A1 Greetings (`eg-a1-u02`). Nothing goes live until it has been tried on a phone.
5. Transcription limit: signed-in users get 300 an hour each; signed-out visitors keep 60 an hour per IP.

## How it works
- **Scripted teaching, live reactions.** Scripts are written by hand (`content/guided/<dialect>/<topicId>.txt`). `npm run build:guided` turns one into `src/lib/data/guided/<dialect>/<topicId>.json` and records every line once as an mp3 in `static/audio/guided/`. Files are named by a hash of voice + text, so an edit re-records only the changed lines.
- **Voices.** The English tutor (Google Chirp 3 HD "Aoede", chosen by the user over ElevenLabs and Nur), a native voice for all Arabic being taught (Egyptian: ElevenLabs "Ahmad", chosen by the user over Nur, Haytham and Fattah; other dialects: Nur until compared), and a second native voice for the scene partner.
- **Lesson shape.** A script is a list of sections; each is one `guided` step in the lesson, so progress, resume, completion and XP work as before. A section is a list of beats: something is said, then (optionally) the learner answers.
- **Support fades:** repeat → recall from English → answer in a scene → live role-play with goals.
- **When it goes wrong:** 1st miss: name the missing word, give the authored tip, replay slowly. 2nd: slowly again. 3rd: move on, and bring it back before the role-play. Silence: one nudge, then wait for a tap.
- **Voice commands:** repeat, slower, skip, "what does that mean?", help. Buttons do the same.
- **Mic:** one stream for the whole lesson, muted while the tutor talks. A volume-based detector ends the turn when the learner stops. Silence is never sent for transcription.

## What the tutor must not claim
Tested 2026-12-29 with synthetic speech. Chirp 3 turned صباه الهير into صباح الهير, and does not tell izzayak from izzayik. Gemini 2.5 Flash listening for ح vs ه missed the wrong one 2 times in 3. So the tutor **teaches** sounds (what to do with the throat, slow model) but only **corrects** words that are missing or different. Revisit if we find a scorer that works on sounds.

## Before converting the other 197 units
- Try the pilot on an iPhone (Safari and the app): mic, volume, turn-taking in a noisy room.
- Audio (2026-12-30): the live app plays clips from the public Supabase bucket `guided-audio`; the dev server plays `static/audio/guided`, which is git-ignored. After recording, run `npm run upload:guided` before deploying: it uploads what's missing and checks every clip. Browsers keep clips for a year, so a redone clip needs a new name: add it to `content/guided/retakes.json` and rebuild its lesson.

## Status (2026-12-30)

- Recorded and playable locally: all of Egyptian A1 (`eg-a1-u02` to `eg-a1-u20`). Every native recording passes the app's own answer check. Nobody has played u03 to u20 yet.
- Speech-to-text writes some right answers in another form ("8:15", "inshallah"). List those as alternatives on the `@phrase` line; they are matched exactly.
- The Arabic voice adds formal endings ("sa'atan", "ukhta") unless the spelling rules them out; `speech-spelling.ts` does that for Egyptian. A few short words still need several takes, so listen to new Arabic clips after recording. About 28 A1 clips were hand-picked takes: deleting their mp3s loses them.
- `npm run build:guided` only checks drafts. `-- --record=eg-a1-u03,...` records them and writes their JSON, which is what makes a lesson appear in the app.
- Google's free allowance is 1M characters a month. The build stops at 900,000 (counted in `content/guided/google-usage.json`). Record more only after the user has seen $0 for Text-to-Speech on the billing report.
- Egyptian A2 (`eg-a2-u01` to `eg-a2-u20`): recorded 2026-12-30 and in the app on this branch. Every spoken answer's native clip passes the app's answer check with the lesson's phrase hints; clips with wrong endings were retaken. Not played by a person yet.
- Egyptian B1 and B2 (`eg-b1-u01` to `eg-b2-u20`, 40 lessons): recorded 2026-12-30 and in the app on this branch. 781 of 782 spoken answers pass the app's check. Every Arabic clip was listened to twice by Gemini in shuffled 20-clip requests; 10 wrong endings were replaced. That check misses roughly a third of bad endings, and nobody has played these lessons yet.
- Checking costs money: always cap it. Keep Gemini's thinking on, join about 20 clips per request, shuffle between passes, then re-listen to flagged clips alone. For single words the voice is cleanest when the text ends with "!" instead of a full stop.
- Egyptian spelling for the voice now covers learned words (iqtisaad keeps its q; tazkara, muzee' say z; mumassil says s), links "-it" when the ة has a kasra (sawrit yulyu), and sends a full stop so the last word gets no extra vowel. Before recording new Egyptian drafts, compare the q/s/z in each translit with `spellForSpeech`.
- Alphabet (2026-12-30): `content/guided/<dialect>/alphabet-N.txt` uses the same build, played from `/alphabet`; a dialect or lesson without one keeps the tap-through lesson. Extra script lines: `LETTER: ba` (big letter card), `YOU: id read` (only the Arabic shows), `@review` (go back over missed words; there's no role-play). All six are recorded in Egyptian and Levantine; many short clips are hand-picked takes, so deleting their mp3s loses them. `--record=alphabet-1` builds both dialects. ث and ذ have two sounds each in Egyptian and Levantine (everyday words t/d, formal words s/z): teach both.
