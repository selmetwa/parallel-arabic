# Handover: guided speaking lessons in Levantine (A1–B2)

You are taking over the **Levantine** version of our guided speaking lessons. Another agent is doing Egyptian A2–B2 in the same folder at the same time. Read this whole file before you start.

## The job
Write a guided lesson script for each of the 79 Levantine speaking units: `base-a1-u02`–`u20` (19), and `base-a2`, `base-b1`, `base-b2` `u01`–`u20` (20 each). Then record them, once the user approves the voices and the recording.

A guided lesson is led by an English voice tutor, like speak.com. The learner taps Start once, then only listens and talks. The tutor explains sounds and dialect quirks, models each phrase with a native voice, asks for it back, sets up small scenes, and ends in a live role-play.

## Where to work
- Folder: `/Users/sherifelmetwally/Projects/parallel-arabic-feature`, branch `guided-speaking`. **The code is not committed**, so a new worktree or clone won't have it.
- Don't commit, push, stash, reset or switch branches. Commit only if the user asks.
- The user's dev server is on port 5173. Leave it running.
- **Yours:** `content/guided/levantine/`, `src/lib/data/guided/levantine/`, the Levantine entries in `src/lib/guided/voices.ts`, and the Levantine rules (with tests) in `src/lib/utils/speech-spelling.ts`.
- **Not yours:** everything under `egyptian-arabic`. Never delete or rename files in `static/audio/guided/`: some Egyptian clips are hand-picked takes that can't be rebuilt from the scripts.
- **Shared code** (`scripts/build-guided.ts`, `scripts/lib/guided-authoring.ts`, `src/lib/guided/*`, `GuidedLesson.svelte`, `content/guided/common.txt`): keep edits small, re-read the file just before editing, and run the tests after.

## Read first
1. `docs/plans/2026-12-29-guided-speaking.md`: decisions and how it works.
2. `content/guided/egyptian-arabic/eg-a1-u13.txt` and `eg-a1-u15.txt`: finished scripts to copy the style of.
3. `scripts/lib/guided-authoring.ts`: the parser, and the checks each script must pass.
4. `content/speaking-v2/levantine/<id>.txt` and `.json`: your source for each unit (vocabulary, dialogues, role-play brief). The build needs the `.json` for the role-play.
5. `CLAUDE.md` and `.claude/CLAUDE.md`.

## Decisions already made by the user
- Guided lessons replace the current speaking lessons. Voice only: no named character, no face.
- The tutor speaks English at every level, B2 included. The Arabic gets harder; the explanations stay in English.
- Tutor voice: Google Chirp 3 HD "Aoede" (`TUTOR_VOICE`), for every dialect.
- Write the scripts yourself; don't generate them with Gemini.
- Keep writing batches without stopping to check in.
- Never write "AI" in anything a learner sees.

## Script format
File: `content/guided/levantine/<id>.txt`. Lines starting with `#` are comments.

```
@partner Hoda | f                 scene partner, f or m
@roleplayer Passer-by | m         optional: someone else for the role-play
@phrase id | tashkeel | translit | english | other accepted answers ; separated ; like this
@section Title
T: Tutor line. {phrase} plays it, {phrase:slow} plays it slowly.
NOTE: ع | short note about a letter, shown on screen
YOU: phrase-id                    learner repeats it
YOU: phrase-id recall             learner says it from memory
HELP: tip after a miss            goes right after YOU or ENG
M: {phrase}                       the scene partner says it
ENG: phrase-id | answer ; answer  learner answers in English
@mission phrase-id | goal         role-play goals, at the end of the last section
```

`accept` answers are matched word by word. Answers with digits or Latin letters are matched exactly.

### Writing rules
- **The English tutor must never say Arabic**, not even romanized ("say *shu*") or spelled out ("ee", "oo"). Use `{phrase}`, or plain words such as "a long E sound".
- About 25–32 speaking turns in 6–7 sections. Move from repeating, to recall, to a short scene, to the role-play.
- Put a HELP on every recall.
- List the forms a learner might reasonably use: masculine and feminine, with or without "I", common spelling variants.
- Use spoken Levantine, not formal forms, even where the source unit is stiff.
- The tutor may teach how to make a sound, but must not say it heard one. Speech recognition can't tell ح from ه, or many masculine/feminine pairs.
- Short, warm, specific lines. Include real cultural or dialect points.

## Commands
```
npm run build:guided                                      # checks every script; free, records nothing
npm run build:guided -- --record=base-a1-u02,base-a1-u03  # records what's missing; the lessons then appear in the app
npx vitest run src/lib/guided src/lib/utils
```
Nothing appears in the app until it is recorded.

**First step:** the build stops with "No partner voice for levantine" as soon as `content/guided/levantine/` exists, and that would block the Egyptian agent too. Add a Levantine entry to `PARTNER_VOICE` in `voices.ts` **before** you create the folder.

## Voices: the user has to choose
- **Native voice:** not chosen. With no entry in `NATIVE_VOICE_ID`, it falls back to a Nur Syrian voice. For Egyptian, the user listened to about six samples of the same lines and picked one. Do the same: put samples in `~/Desktop/levantine-voice-samples`, and ask.
- **Partner voices:** one female and one male Levantine voice from the user's ElevenLabs account, both different from the native voice. Confirm the names exist in the account.
- **Which Levantine:** the app's default variety is Syrian, and the source units use forms like `huwwe`, `hinnin`, `mnih`. Keep that unless the user says otherwise.
- **Stock praise:** `common.txt` has two Arabic words (bravo, mumtaz) in the Egyptian voice, and every dialect shares them. Tell the user, or give Levantine its own lines.

## Cost and permission to record
- **Don't record lessons until the user says yes.** The user wanted to see $0 for "Cloud Text-to-Speech API" on the Google billing report first, and has only approved Egyptian A1 so far.
- Google: 1M characters a month free. The build counts usage in `content/guided/google-usage.json` (shared with Egyptian) and stops at 900,000. A unit takes about 2,800.
- ElevenLabs: Egyptian A1 was estimated at about 6,100 credits, before re-recording. The account had about 280,000 on 2026-12-29 and resets on January 7. Stop at 40,000 left. It allows 10 requests at once; the build uses 5.

## Lessons from Egyptian: these cost us hours
1. **The voice adds formal case endings.** ة came out as "-atan" (sa'atan), and أخت as "ukhta". Spelling it with ه gave "-ahu". What worked: write ة as ا, and put a sukun on a final consonant. This is in `dropCaseEndings()` in `speech-spelling.ts`, for Egyptian only.
   **Levantine needs its own rule**, because ة is often said "e" (madrase, talbe) and sometimes "a" after certain consonants. The scripts mark this with a kasra (طالْبِة). Test spellings on about 20 words in the chosen voice before recording any lesson.
2. **"The X of the Y" keeps its t.** Don't apply the ة rule there.
3. **Clip names come from what the voice reads.** Changing a spelling rule re-records every clip it affects, so settle the rules first.
4. **Speech recognition hides mispronunciations**, because it tidies the spelling. To check a clip, ask `gemini-3.8-flash` to write the exact sounds in Latin letters, without correcting them, 3 times. Retake a clip if 2 of 3 are wrong. A listening script you can adapt: `/private/tmp/claude-501/s/837362255791/scratchpad/listen.ts` (temporary folder, so copy it soon).
5. **Make check scripts fail loudly.** One of ours counted failed requests as passes.
6. **The answer check must accept the native voice.** Run each native clip through `/api/speech-to-text`'s model with the lesson's phrases as hints, then through `scoreBest` and `passes`. Recognition writes times as "8:15" and some words in Latin letters; add those forms to the phrase's accepted answers.
7. **The English voice misreads some text.** "Amm Hassan" became "A.M.M. Hassan", and a line ending in an unfinished "my name is" gained a stray sound. Use full sentences.
8. Phrase hints and short-word scoring were only tested in Egyptian. Check them with the Levantine recognizer (`ar-LB`).

## Order of work
1. Read, then add the partner voices so the build runs.
2. Make native voice samples and ask the user to choose. Start on the A1 scripts while you wait.
3. Once a voice is chosen, settle the Levantine spelling rules, with tests.
4. Record **one** lesson (`base-a1-u02`), if the user agrees, and have them play it. Fix what they notice.
5. Finish A1, then A2, B1 and B2. Record a level at a time, after approval, with the checks above.

## Tell the user
- Levantine C1 and C2 have no source units, so B2 is the end of this job.
- Before launch, the audio must move out of the repo (53 MB for Egyptian A1 alone, including old takes), and someone has to test on a real phone.

## Audio upload (added 2026-12-30)

The live app plays clips from the `guided-audio` bucket, and `static/audio/guided` is git-ignored. After recording lessons, run `npm run upload:guided` (it uploads what's missing for every dialect, then checks all of it). Don't replace an uploaded mp3 under the same name: browsers keep it for a year. Add it to `content/guided/retakes.json` (`{ "<clip>": 2 }`), rebuild the lesson, and the new take gets its own name.
