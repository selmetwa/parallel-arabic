-- Free-trial state (ms since epoch), written by the Stripe and RevenueCat webhooks.
-- trial_ends_at is set only while the learner is on a trial; trial_started_at is kept.
-- Run before deploying the trial-tracking branch: the webhooks write these columns.
-- See docs/plans/2026-12-25-trial-activation.md.

alter table public."user"
  add column if not exists trial_started_at bigint,
  add column if not exists trial_ends_at bigint;
