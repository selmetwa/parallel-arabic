# Getting dictionary entries indexed

Search Console (2026-12-11): 11,648 URLs "Discovered – currently not indexed", ~97% of them
`/dictionary/{dialect}/{uuid}` pages. None had been crawled. They jumped from ~440 to ~11.6k
the week `/sitemap-dictionary.xml` (13,091 entries) went live (commit f5874e44, 2026-11-28).

Why Google is holding back:

- 13k new UUID URLs landed in one sitemap on a small site, so Google is rationing the crawl.
- The entries are orphans. The dictionary page browses topics with buttons, not links, and
  entries don't link to each other, so the sitemap is the only way in.
- The URLs carry no meaning (UUIDs).

## Changes

1. **Readable URLs.** Add a `word.slug` column, unique per dialect, built from the English gloss and the
   transliteration (`book-kitaab`). Run `npm run backfill:word-slugs` after seeding new words. The entry route
   becomes `/dictionary/[dialect]/[slug]`. Old UUID URLs 301 to the slug URL. Words without a slug still
   resolve by id.
2. **Internal links.**
   - Topic pages at `/dictionary/{dialect}/topic/{topic}`, paginated, indexable. They replace the
     `?category=` buttons, and old `?category=` URLs 301 to them.
   - On the dictionary home page: topic links plus the most common words.
   - On each entry page: neighbouring words from the same topic (so every entry is linked from another
     entry), words sharing the root, and the topic link.
   - From other pages: conjugation pages link to the verb's entry. Story covers link "Words you'll meet"
     to entries. How-to-say and "other dialects" links use slug URLs.
3. **Fewer, stronger sitemap URLs.** Per dialect, only the top `DICTIONARY_SITEMAP_PER_DIALECT` (500)
   entries: grammar details cached first, then audio, then frequency. Topic pages are listed too.
   Raise the cap as Search Console shows them indexed.
4. **One sitemap per dialect.** `/sitemap-dictionary.xml` becomes a sitemap index of
   `/sitemap-dictionary/{dialect}.xml`.

DB migration (applied to prod 2026-12-11, backfill run: 20,237 slugs):

```sql
alter table public.word add column if not exists slug text;
create unique index if not exists word_dialect_slug_key on public.word (dialect, slug) where slug is not null;
-- "Same root" links on dictionary entries.
create index if not exists word_details_root_idx on public.word_details (root) where root is not null;
```

Then run `npm run backfill:word-slugs`.

Not changed: the 25 `generated_story` URLs in the report return 200. They're simply uncrawled, like the rest.
