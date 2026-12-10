import { checkUserSubscription } from '$lib/helpers/subscription';
import { liveStreakOf } from '$lib/helpers/streak';

interface ContextUser {
  id?: string | null;
  subscriber_id?: string | null;
  email?: string | null;
  is_subscriber?: boolean | null;
  subscription_end_date?: string | number | Date | null;
  has_used_trial?: boolean | null;
  target_dialect?: string | null;
  target_variety?: string | null;
  proficiency_level?: string | null;
  goal_level?: string | null;
  total_xp?: number | null;
  current_level?: number | null;
  current_streak?: number | null;
  longest_streak?: number | null;
  streak_freezes?: number | null;
  last_activity_date?: number | null;
  timezone?: string | null;
  total_lessons_viewed?: number | null;
  total_saved_words?: number | null;
  account_type?: string | null;
}

/**
 * Per-user fields exposed to every page. Shared by the root layout's server
 * load and /api/me, which prerendered pages use to fill in the real values
 * (their layout data is built once, anonymously, at build time).
 */
export function getUserContext(user: ContextUser) {
  const isSubscribed = checkUserSubscription(user);

  return {
    // The id RevenueCat must be logged in with: public.user.id, which the
    // webhook and verify endpoint look up. Not page.data.user.id, which
    // +layout.ts sets to the Supabase auth user on most pages.
    purchasesUserId: user.id ?? null,
    // Stripe "sub_…", an Apple transaction id, or a product id/date from older saves.
    subscriberId: user.subscriber_id ?? null,
    isSubscribed,
    // 'tutor' accounts only use Classroom.
    accountType: user.account_type === 'tutor' ? 'tutor' : 'learner',
    // Card-up-front trial is offered once per account, and only to users who
    // aren't already subscribed. Consumers must also check they're not running
    // inside the native app before showing any trial copy.
    trialEligible: !isSubscribed && !user.has_used_trial,
    targetDialect: user.target_dialect || null,
    // Null until the column exists and the learner (or onboarding) picks one.
    targetVariety: user.target_variety || null,
    proficiencyLevel: user.proficiency_level || null,
    goalLevel: user.goal_level || null,
    userXp: user.total_xp ?? 0,
    userLevel: user.current_level ?? 1,
    // For the streak badge in the sidebar and mobile header.
    streak: liveStreakOf(user),
    // What they've built so far, for the paywall popup to reflect back.
    progress: {
      streak: user.current_streak ?? 0,
      lessons: user.total_lessons_viewed ?? 0,
      savedWords: user.total_saved_words ?? 0
    }
  };
}

export type UserContext = ReturnType<typeof getUserContext>;
