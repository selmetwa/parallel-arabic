import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { recordCronRun } from '$lib/server/health-checks';
import { supabase } from '$lib/supabaseClient';
import { sendBrandedEmail, sendOnboardingNudgeEmail, type BrandedEmail } from '$lib/server/email';
import { firstLesson } from '$lib/helpers/first-lesson';
import { isPaywalled } from '$lib/server/paywall-experiment';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { formatDialectName } from '$lib/utils/seo';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const BATCH_SIZE = 50;

const USER_FIELDS =
  'id, email, target_dialect, proficiency_level, paywall_variant, onboarding_completed, is_subscriber, subscription_end_date, has_used_trial';

type NudgeUser = {
  id: string;
  email: string;
  target_dialect: string | null;
  proficiency_level: string | null;
  paywall_variant: string | null;
  onboarding_completed: boolean | null;
  is_subscriber: boolean | null;
  subscription_end_date: number | null;
  has_used_trial: boolean | null;
};

const paywalled = (u: NudgeUser) => isPaywalled(u, checkUserSubscription(u));

// The same first lesson onboarding pointed them to, not a page to choose from.
function getCtaUrl(proficiencyLevel: string | null, targetDialect: string | null): string {
  return firstLesson(targetDialect, proficiencyLevel).href;
}

/**
 * For people who finished onboarding but stopped at the trial offer. Behind the hard
 * paywall every lesson link leads to /paywall, so this sends them straight there.
 */
function trialOfferEmail(day: 1 | 3, targetDialect: string | null): BrandedEmail {
  const dialect = targetDialect ? formatDialectName(targetDialect) : 'Arabic';
  const zeroToday = "It's $0 today, and you can cancel any time in the first 7 days without being charged.";
  return day === 1
    ? {
        subject: `Your ${dialect} plan is ready`,
        heading: 'Your plan is ready',
        paragraphs: [
          `You set up your ${dialect} plan, and your first lesson is waiting. Start your free week to begin.`,
          zeroToday
        ],
        cta: { label: 'Start my free week', path: '/paywall' }
      }
    : {
        subject: `Your free week of ${dialect} is still waiting`,
        heading: 'Still want to learn Arabic?',
        paragraphs: [
          `Your ${dialect} plan is still set up, right where you left it. A few minutes a day is enough to start.`,
          zeroToday
        ],
        cta: { label: 'Start my free week', path: '/paywall' }
      };
}

async function sendInBatches(users: NudgeUser[], send: (u: NudgeUser) => Promise<unknown>, label: string) {
  let sent = 0;
  for (let i = 0; i < users.length; i += BATCH_SIZE) {
    await Promise.allSettled(
      users.slice(i, i + BATCH_SIZE).map(async (user) => {
        try {
          await send(user);
          sent++;
        } catch (err) {
          console.error(`Failed to send ${label} to user ${user.id}:`, err);
        }
      })
    );
  }
  return sent;
}

/**
 * `noActivityYet` keeps people who have already started learning out of the nudge.
 * Paywalled users can't learn, but onboarding's own XP sets their activity date, so the
 * trial offer email skips that filter.
 */
function usersCompletedBetween(gte: number, lt: number, noActivityYet: boolean) {
  let query = supabase
    .from('user')
    .select(USER_FIELDS)
    .eq('onboarding_completed', true)
    .eq('email_notifications_enabled', true)
    .not('email', 'is', null)
    .gte('onboarding_completed_at', gte)
    .lt('onboarding_completed_at', lt);
  if (noActivityYet) query = query.is('last_activity_date', null);
  return query;
}

export const GET: RequestHandler = async ({ request }) => {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = Date.now();
    let emailsSent = 0;

    // Free-plan users: "your lessons are waiting", 1 and 3 days after onboarding.
    const nudgeWindows: { day: 1 | 3; gte: number; lt: number }[] = [
      { day: 1, gte: now - 2 * DAY_MS, lt: now - 1 * DAY_MS },
      { day: 3, gte: now - 4 * DAY_MS, lt: now - 3 * DAY_MS }
    ];

    for (const w of nudgeWindows) {
      const { data, error } = await usersCompletedBetween(w.gte, w.lt, true);
      if (error) {
        console.error(`Error fetching users for day-${w.day} onboarding nudge:`, error);
        continue;
      }
      const users = ((data ?? []) as NudgeUser[]).filter((u) => !paywalled(u));
      emailsSent += await sendInBatches(
        users,
        (u) => sendOnboardingNudgeEmail(u.email, u.id, w.day, getCtaUrl(u.proficiency_level, u.target_dialect)),
        `day-${w.day} onboarding nudge`
      );
    }

    // Paywalled users who left at the trial offer: "start your free week". The first
    // goes out 2 to 26 hours after onboarding (the cron runs once a day), the second
    // two days later. Each window is 24 hours wide, so nobody gets the same email twice.
    const offerWindows: { day: 1 | 3; gte: number; lt: number }[] = [
      { day: 1, gte: now - 26 * HOUR_MS, lt: now - 2 * HOUR_MS },
      { day: 3, gte: now - 74 * HOUR_MS, lt: now - 50 * HOUR_MS }
    ];

    for (const w of offerWindows) {
      const { data, error } = await usersCompletedBetween(w.gte, w.lt, false);
      if (error) {
        console.error(`Error fetching users for day-${w.day} trial offer email:`, error);
        continue;
      }
      // Only people who can still start a trial; a lapsed trial gets no "free week" email.
      const users = ((data ?? []) as NudgeUser[]).filter((u) => paywalled(u) && !u.has_used_trial);
      emailsSent += await sendInBatches(
        users,
        (u) => sendBrandedEmail(u.email, trialOfferEmail(w.day, u.target_dialect)),
        `day-${w.day} trial offer email`
      );
    }

    await recordCronRun('onboarding-nudge');
    return json({ success: true, message: 'Onboarding nudge emails processed', emailsSent });
  } catch (error) {
    console.error('Error in onboarding-nudge cron job:', error);
    return json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
};
