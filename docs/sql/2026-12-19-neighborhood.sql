-- The Neighborhood (/neighborhood): story progress and what each character
-- remembers about a player (docs/plans/2026-12-19-neighborhood.md,
-- docs/plans/2026-12-20-neighborhood-story.md).
--
-- Until this runs, signed-in players' progress and memories are kept in their
-- browser only (src/lib/server/neighborhood/store.ts falls back when the
-- tables are missing).

create table if not exists public.neighborhood_state (
  user_id text not null references public."user"(id) on delete cascade,
  dialect text not null,
  -- Story position, goals done, street news and gender (WorldState in src/lib/neighborhood/chapters.ts).
  world jsonb not null default '{}'::jsonb,
  -- Conversation turns taken on turns_day (the free daily allowance).
  turns_day text,
  turns integer not null default 0,
  visits integer not null default 0,
  last_visit_at bigint,
  primary key (user_id, dialect)
);

create table if not exists public.neighborhood_memory (
  user_id text not null references public."user"(id) on delete cascade,
  dialect text not null,
  character_id text not null,
  -- Short facts the character remembers about the player, newest first.
  facts jsonb not null default '[]'::jsonb,
  last_talk_at bigint,
  primary key (user_id, dialect, character_id)
);

-- The app reaches these tables through the service role key only (see 2026-10-28-enable-rls.sql).
alter table public.neighborhood_state enable row level security;
alter table public.neighborhood_memory enable row level security;
