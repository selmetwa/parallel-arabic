# Voice-led tutor page

Make `/tutor` work like the guided speaking lessons: one tap, then talk.

## Why
Most people who open a scenario never say anything, few finish one, and few come back another day. Those who do take part almost always use their voice.

Success: more people who start a scenario speak, and more come back another day.

## Steps
1. **Hands-free scenarios.** The tutor teaches the phrases, then a live partner with three goals. Replaces the flashcards and the tap-to-record chat.
   - [x] Trial: Egyptian "Ordering at a Café", at first only with `/tutor?voice=1`; the default since January 2
   - [x] User tried it on the computer: some of the partner's Arabic was mispronounced
   - [ ] User tries it on a phone
   - [x] Free part: one scenario from start to finish (it can be repeated), then the paywall. Counted in the browser once they pass its first section
   - [x] All ten scenarios in Egyptian, Levantine, Fusha and Iraqi, and the three Darija ones: recorded, local only
   - [x] Gulf (Maryam teaches, Sultan is the partner) and Saudi (Sara, Jeddawi): all 20 recorded, local only
   - [ ] Re-record the phrases below that the lessons share
   - [ ] Save the role-play to the learner's history and word list
   - [ ] "Create your own": needs live English speech and generated phrases, so estimate the cost per conversation first
2. **Spoken corrections** in the role-play: one every few turns, for wrong or missing words, never accent.
3. **Hands-free open chat** that opens from their last lesson.
4. **Spoken wrap-up** with phrases to practise again.

Typing and the transcript stay, behind a button. Class chats (`?session=`) keep the current page.

## How the trial works
- Draft and brief: `content/guided/egyptian-arabic/scenario-ordering-coffee.txt` and `.json`. Record with `npm run build:guided -- --record=egyptian-arabic/scenario-ordering-coffee`.
- `VoiceScenario.svelte` plays it fullscreen with `GuidedLesson`. Any scenario with a recorded `scenario-<id>` script is hands-free. Custom scenarios and class chats use the written flow.
- Events: `tutor_scenario_started` with `format: 'voice'`, `tutor_voice_scenario_finished`, `tutor_voice_scenario_exited`, plus the `guided_*` events.
- Measured locally: a live reply starts playing 1.5 to 2.2 seconds after the request. Waiting for the learner to finish (1.5 s) and speech recognition come on top.
- Before it is live: upload the clips (`npm run upload:guided`).

## Pronunciation (January 2)
- The partner's live replies had no vowel marks, so the voice guessed ("3asharan", "2aho" for 2ahwa). `/api/tutor-chat`, `/api/tutor-hint` and `/api/scenario-intro` now also return `arabicTashkeel`, and the voice reads that. All 287 written scenario lines have it too.
- `npm run check:voice -- egyptian-arabic/scenario-ordering-coffee --live` lists the clips that sound wrong. It can't tell ح from ه. Needs a dollar cap (`--max`, default 0.50).
- The role-play shows everything said so far, on the end screen too, and joins the chat on `/tutor` when it closes.
- Checked all 348 recorded phrases: 47 flagged. Re-recorded the seven clear ones that only scenarios use. Flagged but left, because published or finished lessons use the same clip: Darija عندي خو وخت; Egyptian slow ده بكام and الحساب لو سمحت; Iraqi شكد الساعة and بعيد من هنا; Levantine المطار and كم الساعة. A new take needs an entry in `content/guided/retakes.json`.
- Live replies now take their vowels from the transliteration where it lines up (`withTashkeel`), because the model's own marks slip into formal Arabic (مِنَيْن for "mineen"). Still flagged in about 10 of 25 replies, mostly Darija and single vowels.
- Gulf: eight flagged clips re-recorded and passed the check, six of them shared with the Gulf lessons. Live replies: Saudi 0 of 8 flagged, Gulf 3 of 8.
