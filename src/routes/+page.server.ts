import { StripeService } from "$lib/services/stripe.service";
import { redirect, fail } from "@sveltejs/kit";
import type { Actions } from "./$types";
import { supabase } from "$lib/supabaseClient";
import { dueFilter } from "$lib/server/srs-due";
import { checkUserSubscription } from "$lib/helpers/subscription";
import type { LeaderboardEntry } from './api/leaderboard/weekly/+server';
import { getStoriesPaginated } from "$lib/helpers/story-helpers";
import { BLOCKED_STORY_IDS } from "$lib/constants/stories/blocked";
import { env } from "$env/dynamic/private";
import { isPlanId } from "$lib/constants/pricing";
import { firstLesson } from "$lib/helpers/first-lesson";
import { loadToday, resolveInProgressLesson } from "$lib/server/today-path";
import { loadQuests } from "$lib/server/quests";
import { listStudentAssignments } from "$lib/server/classroom/store";
import { kindInfo } from "$lib/classroom/kinds";
import { classroomEnabledFor } from "$lib/constants/feature-flags";

function proficiencyToDifficulty(level: string | null | undefined): string | null {
  if (!level) return 'a1';
  
  return level.toLowerCase();
}

import type { PageServerLoad } from "./$types";

/**
 * Home page load
 *
 * Check the current status of the subscription and return to the page so adjust
 * the options as necessary.
 *
 */
export const load: PageServerLoad = async ({ parent }) => {
  // Get all user data from layout (no additional DB queries needed!)
  const { session, isSubscribed, user } = await parent();

  let wordsDueForReviewCount = 0;
  let totalSavedWordsCount = 0;
  let inProgressGame: { id: string; dialect: string; category: string; game_mode: string; current_index: number; total_questions: number; score: number } | null = null;
  let wordOfDay: { id: string; arabic: string; transliteration: string; english: string; example_egyptian: string | null; example_levantine: string | null; example_darija: string | null; example_fusha: string | null; audio_url: string | null } | null = null;
  let wordOfDaySaved = false;
  let leaderboardTop5: LeaderboardEntry[] = [];
  let leaderboardCurrentUser: { rank: number; xpThisWeek: number } | null = null;
  let mapWords: { id: string; arabic: string; english: string; transliteration: string; dialect: string; category: string }[] = [];
  let weekActivityDates: number[] = [];
  let weekStartTimestamp = 0;

  // Use user data from parent() - already fetched in hooks.server.ts!
  // This eliminates a duplicate database query (~100-150ms saved)
  const dailyReviewLimit = user?.daily_review_limit || 20;
  const totalSentencesViewed = user?.total_sentences_viewed || 0;
  const totalStoriesViewed = user?.total_stories_viewed || 0;
  const totalShortsViewed = user?.total_shorts_viewed || 0;
  const currentStreak = user?.current_streak || 0;

  // Fetch word of the day + leaderboard top 5 for all visitors (no auth required)
  const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const currentUserId = user?.id ?? null;
  const userDialect = user?.target_dialect ?? 'egyptian-arabic';

  const [wordOfDayResult, leaderboardResult] = await Promise.all([
    supabase
      .from('word_of_the_day')
      .select('id, arabic, transliteration, english, example_egyptian, example_levantine, example_darija, example_fusha, audio_url')
      .eq('display_date', todayStr)
      .eq('dialect', userDialect)
      .maybeSingle(),
    supabase
      .from('user')
      .select('id, email, xp_this_week')
      .eq('leaderboard_opt_out', false)
      .gt('xp_this_week', 0)
      .order('xp_this_week', { ascending: false })
      .limit(5)
  ]);

  if (!wordOfDayResult.error && wordOfDayResult.data) {
    wordOfDay = wordOfDayResult.data;
  }

  if (!leaderboardResult.error && leaderboardResult.data) {
    leaderboardTop5 = leaderboardResult.data.map((row, i) => ({
      rank: i + 1,
      displayName: (row.email ?? '').split('@')[0].slice(0, 14),
      xpThisWeek: row.xp_this_week ?? 0,
      isCurrentUser: row.id === currentUserId
    }));

    // If logged-in user is not in top 5, fetch their rank
    if (currentUserId && !leaderboardTop5.some(e => e.isCurrentUser)) {
      const { data: cu } = await supabase
        .from('user')
        .select('xp_this_week, leaderboard_opt_out')
        .eq('id', currentUserId)
        .single();

      if (cu && !cu.leaderboard_opt_out && (cu.xp_this_week ?? 0) > 0) {
        const { count } = await supabase
          .from('user')
          .select('*', { count: 'exact', head: true })
          .eq('leaderboard_opt_out', false)
          .gt('xp_this_week', cu.xp_this_week ?? 0);
        leaderboardCurrentUser = { rank: (count ?? 0) + 1, xpThisWeek: cu.xp_this_week ?? 0 };
      }
    }
  }

  // Fetch review word counts and in-progress games if user is logged in
  if (user?.id) {
    const userId = user.id;
    const now = Date.now();

    const todayDate = new Date();
    const todayMidnight = Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate());
    const activityDate = todayMidnight;
    const dayOfWeek = todayDate.getUTCDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    weekStartTimestamp = todayMidnight - daysToMonday * 86400000;

    try {
      // Run all count queries in PARALLEL instead of sequential (~50-100ms saved)
      const [totalResult, dueResult, gameResult, activityResult, mapWordsResult, weekActivityResult] = await Promise.all([
        supabase
          .from('saved_word')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId),
        supabase
          .from('saved_word')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .or(dueFilter(now)),
        supabase
          .from('game_progress')
          .select('id, dialect, category, game_mode, current_index, total_questions, score')
          .eq('user_id', userId)
          .eq('status', 'in_progress')
          .order('last_played_at', { ascending: false })
          .limit(1)
          .single(),
        supabase
          .from('user_daily_activity')
          .select('word_of_day_saved')
          .eq('user_id', userId)
          .eq('activity_date', activityDate)
          .maybeSingle(),
        supabase
          .from('saved_word')
          .select('id, arabic_word, english_word, transliterated_word, dialect, word:word_id(category)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(150),
        supabase
          .from('user_daily_activity')
          .select('activity_date')
          .eq('user_id', userId)
          .gte('activity_date', weekStartTimestamp)
          .lte('activity_date', todayMidnight)
      ]);

      if (!totalResult.error && totalResult.count !== null) {
        totalSavedWordsCount = totalResult.count;
      }
      if (!dueResult.error && dueResult.count !== null) {
        wordsDueForReviewCount = dueResult.count;
      }
      if (!gameResult.error && gameResult.data) {
        inProgressGame = gameResult.data;
      }
      if (!activityResult.error && activityResult.data) {
        wordOfDaySaved = activityResult.data.word_of_day_saved ?? false;
      }
      if (!weekActivityResult.error && weekActivityResult.data) {
        weekActivityDates = weekActivityResult.data.map((r: any) => r.activity_date);
      }
      if (!mapWordsResult.error && mapWordsResult.data) {
        mapWords = mapWordsResult.data.map((w: any) => ({
          id: w.id,
          arabic: w.arabic_word,
          english: w.english_word,
          transliteration: w.transliterated_word,
          dialect: w.dialect || 'egyptian-arabic',
          category: (w.word as any)?.category || 'Uncategorized',
        }));
      }
    } catch (error) {
      console.error('Error fetching word counts:', error);
    }
  }

  // A lesson left part-way through: it counts as started, and today's path resumes it.
  const inProgressLesson = user?.id ? await resolveInProgressLesson(user) : null;

  // Fetch a single featured/recommended story for logged-in users
  let featuredStory: { id: string; title: string; dialect: string; dialectName: string; difficulty: string } | null = null;
  if (user?.id) {
    const difficulty = proficiencyToDifficulty(user.proficiency_level);
    const targetDialect = user.target_dialect || 'egyptian-arabic';
    const recFilters: { dialect?: string; difficulty?: string } = { dialect: targetDialect };
    if (difficulty) recFilters.difficulty = difficulty;

    const recResult = await getStoriesPaginated(null, 6, recFilters);
    if (recResult.success && recResult.stories) {
      const dialectNames: Record<string, string> = {
        'egyptian-arabic': 'Egyptian Arabic',
        'levantine': 'Levantine Arabic',
        'darija': 'Moroccan Darija',
        'fusha': 'Modern Standard Arabic',
        'iraqi': 'Iraqi Arabic',
        'khaleeji': 'Gulf Arabic (Khaleeji)',
        'saudi': 'Saudi Arabic (Hijazi)',
      };
      const candidate = recResult.stories.find((s: any) => !BLOCKED_STORY_IDS.includes(s.id));
      if (candidate) {
        const s = candidate as any;
        const storyBody = typeof s.story_body === 'string' ? JSON.parse(s.story_body) : s.story_body;
        featuredStory = {
          id: s.id,
          title: storyBody?.title?.english || s.title || 'Untitled',
          dialect: s.dialect,
          dialectName: dialectNames[s.dialect] || s.dialect,
          difficulty: s.difficulty || '',
        };
      }
    }
  }

  // Calculate capped count based on daily review limit
  const cappedReviewCount = Math.min(wordsDueForReviewCount, dailyReviewLimit);

  // Brand-new learners get one "start here" card instead of a page of zeros and
  // equal-weight options (docs/onboarding-v3-plan.md).
  const hasStarted =
    (user?.total_lessons_viewed ?? 0) > 0 ||
    totalStoriesViewed > 0 ||
    totalSentencesViewed > 0 ||
    (user?.total_reviews ?? 0) > 0 ||
    totalSavedWordsCount > 0 ||
    !!inProgressLesson ||
    !!inProgressGame;
  const firstRun =
    user?.id && user.onboarding_completed && !hasStarted
      ? {
          lesson: firstLesson(userDialect, user.proficiency_level, isSubscribed),
          beginner: !user.proficiency_level || user.proficiency_level === 'A1',
          conversationDone: currentStreak > 0 || (user.total_xp ?? 0) > 0
        }
      : null;

  // Today's path and quests lead the page once the first-run card has done its job.
  const today =
    user?.id && !firstRun
      ? await loadToday(user, isSubscribed, { dueNow: cappedReviewCount, inProgressLesson })
      : null;
  const todayPath = today?.path ?? null;
  const quests = user?.id && today ? await loadQuests(user, today) : null;

  // Pick up where they left off: a lesson the main quest doesn't already resume, and a game.
  const resume: { id: string; href: string; icon: string; title: string; subtitle: string; variant: 'teal' | 'rose' }[] = [];
  if (todayPath && inProgressLesson) {
    const lessonHref = `/lessons/structured/${inProgressLesson.dialect}?lessonId=${encodeURIComponent(inProgressLesson.topicId)}&step=${inProgressLesson.stepIndex}`;
    if (!todayPath.steps.some((s) => s.href === lessonHref)) {
      resume.push({
        id: 'lesson',
        href: lessonHref,
        icon: '📖',
        title: `Continue: ${inProgressLesson.title}`,
        subtitle: `Step ${inProgressLesson.stepIndex + 1} – pick up where you left off`,
        variant: 'teal'
      });
    }
  }
  if (todayPath && inProgressGame) {
    const params = new URLSearchParams({
      dialect: inProgressGame.dialect,
      mode: inProgressGame.game_mode,
      category: inProgressGame.category,
      resumeId: inProgressGame.id
    });
    resume.push({
      id: 'game',
      href: `/learn/game/play?${params}`,
      icon: '🎮',
      title: 'Continue your game',
      subtitle: `${inProgressGame.current_index}/${inProgressGame.total_questions} complete – score: ${inProgressGame.score}`,
      variant: 'rose'
    });
  }

  // Classroom: open work from the learner's tutor.
  const fromTutor = user?.id && classroomEnabledFor(user.email)
    ? (await listStudentAssignments(user.id).catch(() => []))
        .filter((a) => a.status !== 'done')
        .slice(0, 4)
        .map((a) => ({ id: a.id, icon: kindInfo(a.kind).icon, title: a.title, subtitle: kindInfo(a.kind).label }))
    : [];

  return {
    fromTutor,
    session,
    isSubscribed,
    subscriptionId: user?.subscriber_id,
    subscriptionEndDate: user?.subscription_end_date,
    user,
    wordsDueForReviewCount,
    cappedReviewCount,
    totalSavedWordsCount,
    totalSentencesViewed,
    totalStoriesViewed,
    totalShortsViewed,
    currentStreak,
    wordOfDay,
    wordOfDaySaved,
    userDialect,
    leaderboardTop5,
    leaderboardCurrentUser,
    mapWords,
    featuredStory,
    weekActivityDates,
    weekStartTimestamp,
    firstRun,
    todayPath,
    quests,
    resume,
  };
};

/**
 * Form actions
 *
 * There are only subscribe and cancel, which are accessible based on the result
 * of the above load statement and what it returns to the page.
 *
 */
export const actions = {
  /**
   * Subscribe
   *
   * Retrieve the price id from the form data. This should have been created in
   * the Stripe developer's console, then create a subscription. If the sessins
   * was successful a client secret is returned and that is passed back to the
   * user via cookies in hooks.server.ts.
   */
  subscribe: async ({ request, cookies, locals: { safeGetSession } }) => {
    const { session } = await safeGetSession();
    
    if (!session?.user) {
      throw redirect(302, '/login');
    }
  
    // The client picks a plan, never a raw price ID. A legacy `price_id` post
    // (a page cached from before the annual plan) is treated as monthly.
    const form = await request.formData();
    const plan = form.get("plan");
    if (plan !== null && !isPlanId(plan)) {
      return fail(400, { error: 'Unknown plan' });
    }
    // Read at runtime so a missing var fails this request, not the build.
    const priceId = plan === 'annual' ? env.STRIPE_ANNUAL_PRICE_ID : env.STRIPE_MONTHLY_PRICE_ID;
    if (!priceId) {
      console.error('❌ Missing Stripe price env var for plan:', plan ?? 'monthly');
      return fail(500, { error: 'This plan is not available right now' });
    }
    
    // A card is collected either way. The trial only decides whether the first
    // charge happens today or in 7 days, and it is offered once per account.
    const { data: dbUser } = await supabase
      .from('user')
      .select('id, email, is_subscriber, subscription_end_date, has_used_trial, subscriber_id')
      .eq('supabase_auth_id', session.user.id)
      .single();

    if (!dbUser) {
      return fail(400, { error: 'Could not find your account' });
    }

    // A paused subscription is resumed from the profile, not replaced by a second one.
    if (dbUser.subscriber_id?.startsWith('sub_')) {
      const existing = await StripeService.getSubscription(dbUser.subscriber_id);
      if (existing?.pause_collection && existing.status === 'active') {
        throw redirect(302, '/profile#subscription');
      }
    }

    const withTrial = !dbUser.has_used_trial && !checkUserSubscription(dbUser);

    console.log('💳 Calling StripeService.subscribe with plan:', plan ?? 'monthly', 'trial:', withTrial);
    
    let stripeSession;
    try {
      stripeSession = await StripeService.subscribe(priceId, {
        userId: dbUser.id,
        email: dbUser.email,
        withTrial
      });
    } catch (error) {
      console.error('❌ Stripe subscription error:', error);
      return fail(500, { error: 'Failed to create subscription' });
    }
    
    console.log('🎯 Stripe session result:', stripeSession ? 'Success' : 'Failed', stripeSession?.client_secret ? 'Has client_secret' : 'No client_secret');
    
    if (stripeSession?.client_secret) {
      cookies.set("client-secret", stripeSession.client_secret, {
        path: "/",
        httpOnly: true,
        secure: true,
      });
      console.log('✅ Redirecting to /pricing/checkout');
      throw redirect(302, withTrial ? "/pricing/checkout?trial=1" : "/pricing/checkout");
    } else {
      console.log('❌ No client secret received from Stripe');
    }

    throw redirect(302, "/pricing/error");
  },

  /**
   * Cancel
   *
   * Retrieve the email from the form data, then attempt to cancel the
   * subscription. Redirect according to success of error.
   */
  cancel: async ({ request, locals: { safeGetSession } }) => {
    const { session } = await safeGetSession();
    
    if (!session?.user) {
      throw redirect(302, '/login');
    }

    try {
      const form = await request.formData();
      const subscriptionId = form.get("subscription_id") as string;
      
      if (!subscriptionId) {
        return fail(400, { error: 'Subscription ID is required' });
      }

      const canceledSubscription = await StripeService.cancel(subscriptionId);
      
      if (canceledSubscription) {
        throw redirect(302, '/pricing/canceled');
      } else {
        return fail(500, { error: 'Failed to cancel subscription' });
      }
    } catch (error) {
      console.error('Stripe cancellation error:', error);
      return fail(500, { error: 'Failed to cancel subscription' });
    }
  },
} satisfies Actions;
