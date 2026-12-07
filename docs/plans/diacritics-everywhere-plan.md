# Diacritics everywhere

Learner feedback (Dec 2026): beginners can't read unvowelled Arabic and want a show/hide
diacritics toggle across the platform, not just a reference guide.

## Goal

One diacritics preference (حَ Enable / Disable diacritics), on by default, saved per browser,
honoured by: Darija lessons, Conversation Practice, Spaced Repetition + Word Bank, Verb
Conjugation, Games (not Room Hunt), Tap to Translate, Dialect Comparison.
Anki decks and Room Hunt are out of scope.

## Where the vowels come from (no content regeneration)

1. **Text that already has tashkeel** (Fusha conjugations, most dialect-comparison words):
   shown as is, stripped when the toggle is off.
2. **Text with a transliteration** (saved words, conjugations, tutor replies, game words):
   `tashkeelFromTransliteration(arabic, translit)` copies the vowels in the transliteration
   onto the Arabic letters at display time (short vowel → harakah, no vowel → sukun,
   doubled consonant → shadda). It aligns letter by letter and gives up (returns plain
   text) when the two don't line up, so it never invents letters. Measured on the
   conjugation data: 94–99% of forms align, per dialect.
3. **Generated on demand** (`POST /api/tashkeel`): when 1–2 leave a word unvowelled and the
   caller passes a dialect, the client batches it to Gemini in the background and swaps the
   result in. Only the marks are taken (copied onto the original letters, tolerating ى/ي,
   ة/ه, hamza-seat swaps), cached in Redis per dialect+text for 180 days, IP-capped.
   On a sample of 25 saved words the converter missed, 22 came back vowelled.
   Answer options in games/quizzes never use it, so one option can't get vowels first.
4. **Darija static lessons**: hand-written map in `src/lib/data/lessons/tashkeel/darija.json`.

Turning the toggle off always strips tashkeel (`stripArabicDiacritics`).

## Pieces

- `src/lib/utils/tashkeel-from-translit.ts` (+ tests, incl. a conjugation coverage floor)
- `src/lib/stores/tashkeel.svelte.ts`: shared, persisted preference + `arabicFor()` helper
- `src/lib/components/DiacriticsToggle.svelte`: the حَ button
- Wire into each feature's display points; answer checking keeps using the plain text.

## Games

Diacritics are applied to displayed words and sentences only. Letter tiles, typed/picked
spelling answers and HarakatPick (which is about the marks) stay unchanged, so no puzzle
gets easier or breaks.

## Verify

- `npx vitest run` for the converter + map tests
- `svelte-check` shows no new errors in touched files
- User checks each feature visually.
