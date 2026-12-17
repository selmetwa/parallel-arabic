# Plan: one page per phrase covering every dialect, plus conversion links

## Context

The competitor gap analysis (`docs/seo-competitor-gap-2026-12-16.md`, Finding 1) found that
Google splits generic searches like "thank you in arabic" (18.1k) across up to 6 of our
dialect phrase pages, so none of them ranks better than about #29. Together these phrases
add up to about 170k of searches that we already rank for on page 2–3.

There is no single page aimed at the generic search. The Fusha page makes this worse: its
title is "Thank You" in **Arabic** (`searchDialectName('fusha')` returns `'Arabic'`), so it
competes for the generic query directly.

The fix is one hub page per phrase at `/how-to-say/<phrase>`, built from the phrase JSON we
already have (all 25 `PHRASE_SEEDS` exist in all 7 dialects). Each dialect page links up to
its hub, and the Fusha titles stop claiming plain "in Arabic".

Second goal: conversions. Phrase pages convert at 0.3%, dialect landing pages at 11%. Every
phrase page already shows `LearnDialectCta`, which links to `/signup`. We'll add a measured
link to the dialect landing page rather than guessing that it helps.

First step of implementation: copy this plan to `docs/plans/2026-12-17-phrase-hubs.md`.

## Phase 1: phrase hub pages at `/how-to-say/<phrase>`

**Route:** extend the existing `src/routes/how-to-say/[slug]/` route (ISR, keep it). In
`+page.server.ts`, check the phrase seeds **first**: if `PHRASE_SEEDS` has the slug, build the
hub and return `{ kind: 'phrase', ... }`. Otherwise fall through to the current word-group
logic and return `{ kind: 'word', ... }`.
- There are two slug collisions: `coffee` and `family` exist both as phrases and in
  `words.json`. The hub wins for those two, and it also renders the word-group cards
  (`getDialectWordGroup(slug)`) as a "The word in each dialect" section, so no content is lost.

**Data:** `getPhrase(dialect, slug)` from `src/lib/data/phrases/manifest.ts`, for each of
`PHRASE_DIALECTS`. Skip any dialect where it returns nothing. Add a small helper there,
`phraseAcrossDialects(slug)`, that returns `PhraseEntry[]` in `PHRASE_DIALECTS` order.

**Page** (`+page.svelte` branches on `data.kind`; put the hub in a new component,
`src/lib/components/PhraseHub.svelte`, so the route file stays readable):
- H1: `How to say "{english}" in Arabic`
- A one-sentence answer per dialect, in the same pattern as the existing word summary line
  ("In Egyptian, 'thank you' is شكرا (shukran), in Levantine ..."). This is what AI
  Overviews and snippets quote.
- A grid with one card per dialect: Arabic, transliteration, `InlineAudioButton`
  (`text=arabicPlain`), the literal meaning, and the first sentence of `usage`. Each card
  links to `/{dialect}/phrases/{slug}`, labelled "More ways to say it, and how people reply".
- `LearnDialectCta source="how-to-say"` with no dialect, matching the word pages.
- `ShortEmbed` if `shortForHowToSay(slug)` returns one.
- A "More phrases in every dialect" chip list linking the other 24 hubs (internal links).
- Footer links: `/how-to-say` and `/arabic-dialects`.

**SEO** (set in the load function's `seo` and `breadcrumbTrail`, as the word groups already do):
- Title: `"Thank You" in Arabic: {fusha arabic} ({translit}) + 6 Dialects, with Audio`,
  falling back through shorter forms with `firstThatFits(TITLE_LIMIT, ...)` from `seo.ts`.
  Export `firstThatFits` and `TITLE_LIMIT` if they aren't exported yet.
- Description: `How to say "thank you" in Arabic: {fusha} in Standard Arabic, {egy} in Egyptian, {lev} in Levantine and 4 more dialects, with audio.`
- Breadcrumbs: Home › Arabic dialects compared › How to say it in Arabic › {english}.
- Structured data: reuse `resolveStructuredData` plus `withShortVideo` in the same way.

## Phase 2: point the dialect pages at the hub

- `src/routes/[dialect=dialect]/phrases/[phrase]/+page.svelte`: in the "in the other
  dialects" section, add a link at the top: `See "{english}" in every dialect side by side →`
  to `/how-to-say/{slug}`. Also add the hub as a breadcrumb step.
- `src/lib/utils/seo.ts` → `phraseTitle` / `phraseDescription`: stop using
  `searchDialectName` for these two only, so Fusha becomes "in Standard Arabic (Fusha)"
  instead of "in Arabic". Leave `searchDialectName` alone for its other callers.
- `src/routes/[dialect=dialect]/phrases/+page.svelte` (the phrasebook index): add one
  line linking to `/how-to-say#phrases`.
- `src/routes/how-to-say/+page.server.ts` and `+page.svelte`: add a "Phrases" section
  (id `phrases`) above the A–Z word list, linking all 25 hubs. Update the meta description
  to mention phrases.

## Phase 3: sitemap

`src/routes/sitemap.xml/+server.ts`: in the how-to-say block, add a URL for each
`PHRASE_SEEDS` slug that isn't already in `dialectWordSlugs()`, so `coffee` and `family`
aren't listed twice. Use priority 0.8, and add `shortVideoSitemapTag` where a short exists.

## Phase 4: measured link to the dialect landing page

`src/lib/components/LearnDialectCta.svelte`: when `dialect` is set, add a secondary text link
under the button, `See how the {dialectName} course works`, to `/{dialect}`. Track it with
`trackEvent('seo_cta_clicked', { source, slug, dialect, target: 'landing' })`, and add
`target: 'signup'` to the existing button event so the two can be compared in PostHog. No
other copy changes, and the box still shows to signed-out visitors only.

## Out of scope (from the same doc, later)

`/alphabet` hub, `/how-to-say` indexing work (needs a Google Search Console check first), the
"what language is spoken in X" posts, and tuning `arabic-numbers`.

## Verification

1. `npm run check`: no new type errors.
2. `npm run build`: succeeds. Phrase pages are still prerendered and the hub route is still ISR.
3. Run `npm run dev` and fetch pages with curl (no browser screenshots; the user checks visually):
   - `/how-to-say/thank-you`: 200, `<title>` contains "in Arabic", 7 dialect cards, a link to
     `/egyptian-arabic/phrases/thank-you`, canonical set to itself.
   - `/how-to-say/coffee` and `/how-to-say/family`: the hub renders and includes the
     word-group section.
   - `/how-to-say/brother` (a word group): unchanged.
   - `/how-to-say/not-a-real-slug`: 404.
   - `/fusha/phrases/thank-you`: title says "Standard Arabic (Fusha)", not "in Arabic".
   - `/egyptian-arabic/phrases/thank-you`: contains a link to `/how-to-say/thank-you`.
   - `/sitemap.xml`: each of the 25 hub URLs appears exactly once (count with `rtk proxy grep -c`).
4. `npm run test:unit` passes.
5. After deploy: ask Google to index `/how-to-say/thank-you` and a few others in Search
   Console. Re-run DataForSEO `ranked_keywords` in 4–6 weeks and compare positions for
   "thank you in arabic", "i love you in arabic" and "welcome in arabic" against the
   2026-12-16 TSV. Compare the PostHog `seo_cta_clicked` split by `target`.
