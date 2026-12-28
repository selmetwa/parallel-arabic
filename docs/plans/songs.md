# Songs (/songs)

Learn-through-songs hub. Egyptian only for now: 3 songs.

- Hub: `/songs`. Song page: `/songs/<dialect>/<slug>`.
- Content: `src/lib/data/songs/<dialect>/<slug>.json`, loaded by `src/lib/data/songs/index.ts`.
  No DB table; a new file shows up on the hub, in the sitemap and in "More songs" automatically.
- Player: `src/lib/components/video/SyncedTranscriptPlayer.svelte` (shared with `/video/[id]`).
- Test: `npx vitest run src/lib/data/songs` checks every file (time order, Arabic/translit/English present).

## Adding a song

1. Find a YouTube upload whose captions are hand-entered Arabic lyrics. Official uploads by
   Mazzika often have them. Auto-generated tracks (full of `[موسيقى]`, words run across cue
   boundaries) are not usable: fixing them means guessing the lyrics.
2. Fetch the captions with the transcript service `/api/youtube-transcript` already uses
   (POST `https://www.youtube-transcript.io/api/transcripts`, body `{"ids":["<videoId>"]}`).
3. Write the JSON: keep each cue's `start`; clean the spelling (أ/إ, ي not ى, في); write the
   transliteration (3=ع, 7=ح, 2=ء/ق, g=ج, no accents) and the English. Repeated chorus lines
   repeat in `lines`, so they light up every time they're sung.
   `dur` = until the next cue starts, capped at the cue's own duration + 2s.
4. Add 5-7 `vocab` words and an `about` line. Set `level`.

## Tried and rejected (no usable captions, Dec 2026)

Amr Diab – Qusad Einy, Khalik Maaya (auto captions); Sherine – Masha'er, 3la Bali (auto);
Hamaki – Ya Sattar, Baeit Maah (no tracks).

## Next

- Practice after a song: fill in the missing lyric with word tiles (no typing), then a vocab quiz into review.
- More Egyptian songs, ideally female artists (Sherine needs a captioned upload).
- Other dialects: Fairuz/Nancy (Levantine), Hussain Al Jassmi (Khaleeji), Kadim (Iraqi).

## Darija (added 2026-12-27)

- Ya Rayah (Rachid Taha, vBu2OXGWBFI), Algerian. Babylone's Zina was removed at the user's request; Raina Rai's "Ya Zina" (vmeF7KcbqaY) replaces it: the user supplied the Arabic and English, and the timings come from the audio. The least certain starts are lines 4, 8 and 12 (1:10, 2:07, 3:03). They are labelled "Darija" (not "Moroccan Darija") via `songDialectName`, with language tag `ar-DZ`.
- Ragda (Cheb Khaled, official audio NbkQQgAr3Kg): the user supplied the lyrics (Latin script). Timed from the audio (see below). The album version has no "M3aha b nadara" verse and ends wordless after 3:19, so those lines were dropped. Unsure readings: الملاين (veils?), المورينات, الكميات (smokes).

## Timing songs by ear: /songs/sync (dev only)

Use this when a video has no hand-entered caption track. Run `npm run dev` and open `/songs/sync`. It returns 404 in production.
- **Existing song:** pick it from the list, click the first line you want to re-time, then tap Space as each line starts. "Save to song file" rewrites that song's `start`/`dur` in its JSON.
- **New song:** paste the YouTube link and the Arabic lines, one per row, repeating the chorus each time it's sung. Tap through the song, then hand the timings JSON to Claude along with the lyrics.
- ← undoes the last tap and rewinds 3s. P plays or pauses. Tap delay (default 0.2s) is subtracted from every tap. 0.75×/0.5× speed makes tapping easier.
- Each line lasts until the next one starts, capped at 7s (`timingsFromStarts` in src/lib/data/songs/timing.ts).

## Timing songs from the audio (local, no captions needed)

The tools are installed outside the repo: `yt-dlp` (Homebrew), and Demucs + faster-whisper in `~/.venvs/demucs` (uv-managed Python 3.11; Homebrew's python@3.11 has a broken pyexpat on this macOS). The scripts are in `scripts/song-timing/`.

1. `yt-dlp -x --audio-format wav -o song.wav <youtube url>` (local only, never part of the site)
2. `~/.venvs/demucs/bin/demucs --two-stems vocals -n htdemucs -o sep song.wav`, which writes `sep/htdemucs/song/vocals.wav`
3. `~/.venvs/demucs/bin/python scripts/song-timing/segments.py vocals.wav 0.35 0.4` lists the sung phrases (start/end). Try a merge gap of 0.12 to split them more finely.
4. `~/.venvs/demucs/bin/python scripts/song-timing/transcribe.py vocals.wav medium` gives rough Arabic words. They're often wrong, but good enough to tell which verse is which. Its timestamps run up to 1s early, so take start times from step 3.
5. Where one phrase holds two lines, `dips.py vocals.wav <guess times>` finds the breath between them.
6. Map lines to phrase onsets and write the start/dur values into the song JSON, then listen once on the song page. Fix any stragglers in /songs/sync.

## Levantine + songs listed in two sections (added 2026-12-27)

- Do You Love Me? / سنيورة (Saint Levant & Fares Sokar, sP2slgIuM-A): the lyrics came from Genius (pasted by the user). The page lives at /songs/levantine/do-you-love-me, and `"alsoIn": ["egyptian-arabic"]` also lists it in the Egyptian section of the hub. Use `alsoIn` instead of copying the song into a second dialect: one page, no duplicate content.
- Lines sung only in English (the intro, and verse 3's "Do you love me / do you need me…") are left out, as are the lines Genius wrote in Arabic script that are really English ("Heart نوحي…" = "Hurtin'…"). Mixed lines with English words (Date, Diva, Story, I love you) are kept.
