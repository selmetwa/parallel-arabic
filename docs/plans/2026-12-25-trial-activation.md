# Trial activation: first 3 days (2026-12-25)

Goal: more free trials turn into paid subscriptions, by getting trialists to
study on several days during the 7-day trial.

## What the data shows (PostHog, ~4 weeks of subscription events)

- Nearly every new subscription is a 7-day free trial: 16 web checkouts ($0) and
  16 Apple starts, all trials.
- Of 13 trials old enough to judge, 6 cancelled, 4 of them within 24 hours.
- Trialists are barely active: 1.0 active days on average for those who
  cancelled, 1.6 days for those who kept the trial.
- Cancel-flow reasons: not using it 6, too expensive 3, other 3, missing content 1.
- Nothing in the reminder system knows about trials (see "Today" below).

The numbers are small. Treat them as a direction, not a measured rate.

## Today

`src/lib/helpers/push-plan.ts` picks at most one push a day, in the learner's
reminder window: `first_day`, `streak`, `reviews` (10+ due) or `comeback`
(3 and 7 days away). A new trialist who goes quiet usually gets nothing,
because they rarely have 10 words due. Push only reaches iOS app users with a
saved device; most trials start on the web, so they get the streak and
comeback emails only.

Nobody is told the trial is about to end.

## 1. Know who is on trial

There is no trial column on `user`, only `has_used_trial` and
`subscription_end_date`.

- Migration: add `trial_started_at bigint` and `trial_ends_at bigint` to
  `public.user` (ms, like the other timestamps). Nullable.
- `src/lib/server/stripe-link.ts`: when `isTrial`, set both from
  `subscription.trial_start` / `trial_end` (seconds → ms). When the status
  becomes `active` or the subscription is revoked, clear `trial_ends_at`.
- `src/routes/api/revenuecat-webhook/+server.ts`: on `INITIAL_PURCHASE` with
  `period_type === 'TRIAL'`, set `trial_started_at` from `purchased_at_ms` and
  `trial_ends_at` from `expiration_at_ms`. On `RENEWAL`, `EXPIRATION` or a
  non-trial purchase, clear `trial_ends_at`.
- `onTrial(user, now)` helper: `trial_ends_at` is set and in the future.
- Check the Apple trial length in App Store Connect. The plan assumes 7 days on
  both stores; the timings below are relative, so it still works if not.

## 2. Trial push and email plan

A new `trial` branch at the top of `pickPush`, ahead of the generic kinds. It
uses the same one-a-day slot, reminder window and `push_sent_at` resend guard.

| Trial day (learner's time zone) | Send if | Message |
|---|---|---|
| Day 1 (the day after starting) | Not active yet today | Next step: the lesson or review they are up to, with the deep link |
| Day 2 | Not active yet today | Builds on day 1: "You learned N words yesterday. Review them in 3 minutes." If day 1 was empty, a short first lesson |
| Day 3 | Not active yet today | The day-3 streak line ("Day 3 makes it a habit") |
| 2 days before `trial_ends_at` | Always (once) | What they did in the trial (days studied, words saved, lessons done) and the end date. Plain, no pressure |

- Days 4 to end−3 fall back to the normal plan (`streak`, `reviews`,
  `comeback`).
- New push kinds: `trial_day1`, `trial_day2`, `trial_day3`, `trial_ending`.
  Copy lives in `copy()` in `src/lib/server/push-reminders.ts`.
- **Email for web trialists.** Learners with no `push_device` row get the same
  four messages as email through `sendBrandedEmail`, from the
  `send-streak-reminders` cron. They respect `email_notifications_enabled` and
  stamp `streak_reminder_sent_at`, so a trial email and a streak email never
  go out the same day.
- The trial-ending message goes to everyone on trial, whether or not they have
  studied. It is the one most likely to stop the day-one cancel, because people
  no longer need to cancel early to avoid being charged.
- Stamp a new `trial_nudges_sent text[]` (or a small `trial_nudge` table) so each
  trial message goes out at most once, even when the day's crons overlap.

## 3. "Your first 3 days" card

Shown after checkout and on the home page while `onTrial` and
`trial_started_at` is less than 3 days ago.

- Three rows, one per day, each a small task with a link:
  1. A lesson in their dialect (or `/alphabet` for A1).
  2. Review the words from day 1.
  3. A speaking or tutor conversation.
- Ticks fill from real activity (`last_activity_date`, lesson progress,
  reviews done that local day). Nothing is stored for the card itself.
- One dismiss button; it stays hidden after that (localStorage).
- `src/routes/pricing/subscribed/+page.svelte` already fires `trial_started`;
  the card replaces its generic "you're in" copy there.
- In the iOS app, the card also offers to turn on reminders if push is off
  (reuse `PushSettingRow`).

## 4. Measure it

- New server events:
  - `trial_converted`: Stripe `invoice.paid` with `amount_paid > 0` on a
    subscription that had a trial; RevenueCat `RENEWAL` after a `TRIAL` period.
  - `trial_nudge_sent` with `kind` and `channel` (push or email).
- PostHog funnel: trial started → active on 3+ trial days → trial converted.
  Compare trials that start after the change with the ones before.
- Watch the cancel-within-24h share fall after the trial-ending message ships.

## Order of work

1. Trial columns and webhook writes, plus `trial_converted` (so the baseline
   starts now).
2. Trial-ending push and email.
3. Day 1–3 nudges.
4. The first-3-days card.

Each step is one PR into master.

## Not in scope

- Changing the trial length or price.
- Discounts in the trial-ending message (the cancel flow already offers a
  pause; ANNUAL40 is separate).
