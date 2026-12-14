# Revenue growth (2026-12-14)

Goal: grow from ~$600/mo toward $10k/mo. The data says search traffic is not the
bottleneck. Turning visitors into signups, and keeping subscribers, is.

## What the data shows

- **Search is growing fast.** Clicks per 30 days: 574 → 1,869 → 6,190 (Sep–Dec).
  Impressions: 40k → 202k → 1.4M. (Search Console export, last 3 months.)
- **Signups did not follow.** Oct 732 → Nov 453 → Dec 257 (13 days).
- **Signup → trial/paid is good and improving:** Oct 3.4% → Nov 8.8% → Dec 9.7%.
- **Retention is weak:** of 43 Apr–Sep starters, 14 are still active. About 80% of
  subscribers are monthly.
- **Most impressions land on phrase pages** ("i love you in arabic", 60k impressions,
  0.1% CTR). Their only call to action is a box at the bottom linking to `/tutor`.
- **High-intent searches sit just below the top 3:** "levantine arabic" (10k impr,
  pos 6.3), "egyptian arabic" (4.2k, pos 6.7), "gulf arabic" (pos 8.9),
  "learn egyptian arabic" (pos 12).

## 1. ANNUAL40 offer link

Stripe coupon `ANNUAL40` exists: 40% off one invoice, on the "Parallel Arabic"
product. That product holds both prices, so the coupon would also work on monthly.
The code must restrict it.

- `src/lib/constants/pricing.ts`: add an `OFFERS` map:
  `annual40 → { coupon: 'ANNUAL40', plan: 'annual', expiresAt: 2027-01-05 }`.
- `src/lib/server/checkout.ts` `createCheckoutSession`: take an optional `offer`.
  If it is a known, unexpired offer, force `plan = 'annual'` and pass the coupon.
  Unknown or expired offers are ignored, and checkout continues at full price.
- `src/lib/services/stripe.service.ts` `subscribe`: accept an optional `couponId`
  and set `discounts: [{ coupon }]`.
  - No trial when a coupon applies. The discount is the incentive, and a trial
    would push the discounted first invoice out by 7 days.
- `/api/checkout-session` and the `?/subscribe` action: pass `offer` through.
- **Landing:** `/pricing?offer=annual40`.
  - Shows the annual card with the price struck through, "$57.60 for your first
    year", and the deadline.
  - Logged-out visitors go through login with `next` back to the same URL.
  - The pricing page is prerendered, so the offer state is read on the client.
- **iOS:** the offer is web only. The page states that.
- **PostHog:** add `offer` to the `checkout_started` event.
- **Verify:** run test-mode checkout with the coupon (same `ANNUAL40` ID in test
  mode). Confirm:
  - Annual is charged at $57.60.
  - The monthly plan can't get the discount.
  - An expired offer falls back to full price.

## 2. ANNUAL40 email campaign

**Recipients:** all free accounts, built from the database:

- `is_subscriber` is false, or the end date has passed.
- No active subscription per `checkUserSubscription`.
- Not whitelisted.
- `email_notifications_enabled = true`.
- **Excluded:** any email containing `whalley`, case-insensitive. This covers
  `marywhalley`. Hardcode it as an exclusion list in the campaign code.

**Steps:**
- **Sending:** a one-off admin action on `/email-sender` ("Send ANNUAL40 offer").
  It uses the existing Mailgun `sendEmail`.
  - Sends in batches of about 50 with a pause between batches, not one
    `Promise.all` over 2,900 addresses.
  - Includes an unsubscribe link.
- **Dry run first:** the action shows the recipient count and a sample. It
  confirms that no `whalley` address is in the list before the real send.
- **Copy:** short and personal. Lead with the dialect they picked at onboarding
  (`target_dialect`).
  - One button to `/pricing?offer=annual40`.
  - The deadline (January 5).
  - Avoid "AI" in the copy.
- **Reminder:** a second email about 2 days before the deadline, to people who
  haven't redeemed. Same exclusions.
- **Gate:** send a test email to the admin address. Sherif approves the final copy
  and count before the real send.

## 3. Signup hook on phrase pages

**File:** `src/routes/[dialect=dialect]/phrases/[phrase]/+page.svelte`

- Add a compact call to action directly under the answer, above the fold on mobile
  (60% of clicks are mobile).
- Make it specific to the dialect. For example: "Learn the 50 {dialect} phrases
  you'll actually use. Free." The button goes to signup with the dialect passed
  through (`/signup?next=…&dialect=…`) and onboarding pre-selects it.
- Keep the bottom box, but point it at signup or onboarding, not the generic
  `/tutor`.
- Apply the same hook to word pages (`/[dialect]/word/[slug]`) and `how-to-say`.
- **PostHog:** add a `phrase_cta_clicked` event with dialect and phrase, so
  signups from these pages can be measured.
- Show the mockup to Sherif before building it.

## 4. Retention

- **Annual upgrade for monthly subscribers.**
  - Stripe monthly subscribers who are past their first renewal see "Switch to
    annual and save 20%" on `/profile#subscription` and the dashboard.
  - It goes through a Stripe subscription update to the annual price, prorated.
- **Honest subscriber counts.**
  - The admin panel (`src/routes/admin-panel/+page.server.ts:105`) and the
    email sender's "subscribers" list (`src/routes/email-sender/+page.server.ts:86`)
    currently use `is_subscriber` alone.
  - Change both to also require a future end date, so 31 lapsed users stop
    showing as subscribers and stop getting subscriber emails.
- **Stale flags.** List the 33 lapsed rows and ask Sherif before clearing
  `is_subscriber` (production data).
- **Why people cancel.**
  - Pull the cancel-flow reasons from PostHog/Stripe (`cancellation_details`).
  - Pick the top 1–2 fixable reasons for a follow-up.

## 5. Push the main search terms into the top 3

Pages: `DialectLanding` hubs for `/levantine`, `/egyptian-arabic`, `/khaleeji`
(gulf), and `/jordanian-arabic`.

- **Titles and meta descriptions:** match the search exactly ("Levantine Arabic:
  learn the spoken dialect, free") and give a reason to click.
  - `/levantine` gets 18k impressions at 0.78% CTR.
  - `/egyptian-arabic` gets 14k impressions at 1.6% CTR.
- **More on-page content** answering what people search: what the dialect is,
  where it's spoken, how it differs from MSA, and how to start. Link internally to
  the frequency list, phrases, stories, and the speaking course.
- **Internal links:** blog posts and phrase pages link to the hub using the main
  search term as the link text.
- **Measure:** compare Search Console position and CTR for these queries 4–6
  weeks later.

## Order

1 → 2 (the email depends on the offer link) → 3 → 4 → 5.

## Not in scope

- Raising the base price ($10 → $15). Decide separately.
- iOS offer codes.
- Paid ads.
- Tutor directory.
