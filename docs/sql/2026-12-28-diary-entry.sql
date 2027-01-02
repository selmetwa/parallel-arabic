-- Daily Diary: one private entry per learner per local calendar day.
-- Matches the server-only tables (quest_claim, activity_event): text ids, ms timestamps,
-- RLS on with no policies, so only the service-role server client can read or write it.
create table public.diary_entry (
	id text primary key,
	user_id text not null,
	day_key text not null,            -- "2026-12-28" in the learner's time zone
	dialect text not null,
	prompt text,
	body text not null,
	corrections jsonb,                -- { sentences: [...], newWords: [...] }
	check_count integer not null default 0,
	created_at bigint not null,
	updated_at bigint not null,
	unique (user_id, day_key)
);

alter table public.diary_entry enable row level security;
