# Onboarding conversion fixes (2026-12-12)

Why: of people who start onboarding, 73% reach the trial offer, but only 13% (web) / 29% (iOS)
start a trial. Behind the hard paywall the rest never come back. Inside onboarding the biggest
leak is the speaking step (~11% leave there), and each extra Try-it screen loses a few percent.

## 1. Speaking step: choose speak, listen or read
`src/lib/components/onboarding/OnboardingConversation.svelte`
- Before the first line, three equal choices: Say it out loud / Just listen / Read only.
  The mic is only requested after "Say it out loud".
- Read only: Arabic, transliteration and English with no audio or mic, and a Next button.
- The in-line "Listen instead" link stays, with a "Read only" link next to it, for people
  whose mic fails mid-way.
- Events: `onboarding_conversation_mode_chosen {mode}`; `onboarding_conversation_finished.mode`
  is now speak | listen | read.

## 2. Shorter Try-it section
`src/lib/components/Onboarding.svelte`
- Try it is Read -> Practice only. Trace and Play are removed from onboarding (the components
  stay in the repo).
- STEP numbers after Practice shift down by two; `onboarding_step_viewed` no longer sends
  `trace` / `play`. The PostHog "Onboarding drop-off by screen" funnel is updated to match.

## 3. Trial offer copy and default
`src/lib/components/SubscribeButton.svelte`, `src/lib/components/TrialOffer.svelte`
- Web trial: "$0 today" is shown above the button, with the price after the trial below it.
- The trial offer defaults to the monthly plan (other SubscribeButtons keep annual).
- The offer's buttons pass a `source`, so `paywall_checkout_started` is recorded from it.
- No A/B split: compare trial starts before and after the deploy on the
  "Signup to paying" dashboard.

## 4. Checkout inside the offer
- `src/lib/server/checkout.ts`: the Stripe session creation from the `?/subscribe` action,
  shared by the action and a new `POST /api/checkout-session` (JSON `{ clientSecret }`).
- On web, TrialOffer (onboarding and /paywall) mounts Stripe's embedded checkout in place
  instead of sending people to `/pricing/checkout`. Stripe still returns to
  `/pricing/subscribed` when they finish. A Back link returns to the offer.

## 5. Email people who leave at the offer
`src/routes/api/cron/onboarding-nudge/+server.ts`, `src/lib/server/email.ts`
- Paywalled users who finished onboarding without a trial or subscription, and have not used
  their trial, get a "Your {dialect} plan is ready, start your free week" email linking to
  `/paywall`, at about 2-26 hours and again 2-3 days after onboarding.
- They no longer get the generic "your lessons are waiting" nudge, which only led to the paywall.
