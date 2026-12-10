import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { supabase } from '$lib/supabaseClient';
import { masteryLevel, MASTERED_STABILITY } from '$lib/srs/fsrs';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription.js';
import { getStoriesByUser } from '$lib/helpers/story-helpers';
import { StripeService } from '$lib/services/stripe.service';
import { computeAchievements } from '$lib/config/achievements';
import { CEFR_LEVELS, isCefrLevel } from '$lib/constants/cefr-levels';
import { env } from '$env/dynamic/private';
import { isDialect } from '$lib/constants/dialects';
import { pausedPaidThrough } from '$lib/subscription/cancel-flow';
import { getStudentRow, listClassesOfStudent, updateStudentRow } from '$lib/server/classroom/store';
import { classroomUser } from '$lib/server/classroom/access';

export const load = async ({ locals, parent }) => {
	const { session, user } = await parent();

  if (!session || !user) {
    throw redirect(302, '/login');
  }

  const userId = user.id;

  // Fetch user's generated stories with full content from storage
  const storiesResult = await getStoriesByUser(userId || '');
  
  let userGeneratedStories = [];
  if (!storiesResult.success) {
    console.error('Error fetching user stories:', storiesResult.error);
  } else {
    userGeneratedStories = storiesResult.stories || [];
  }

  // Fetch user's onboarding data and subscription info
  const { data: userData, error: userError } = await supabase
    .from('user')
    .select('target_dialect, learning_reason, proficiency_level, goal_level, onboarding_completed, daily_review_limit, subscriber_id, subscription_end_date, email_notifications_enabled, leaderboard_opt_out')
    .eq('id', userId)
    .single();

  if (userError && userError.code !== 'PGRST116') {
    console.error('Error fetching user onboarding data:', userError);
  }

  // Determine subscription provider and fetch details
  const isStripeSubscriber = userData?.subscriber_id?.startsWith('sub_') ?? false;
  const isAppleSubscriber = !!(userData?.subscriber_id && !isStripeSubscriber);
  const subscriptionProvider: 'stripe' | 'apple' | null = isStripeSubscriber
    ? 'stripe'
    : isAppleSubscriber
      ? 'apple'
      : null;

  let subscriptionDetails: {
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: number | null;
    status: string | null;
    /** Stripe only: 'month' | 'year' and the price in dollars */
    interval?: string | null;
    amount?: number | null;
    /** Stripe only, while paused: when billing restarts, and when paid access ends. */
    pausedUntil?: number | null;
    paidThrough?: number | null;
  } = {
    cancelAtPeriodEnd: false,
    currentPeriodEnd: null,
    status: null
  };

  if (isStripeSubscriber && userData?.subscriber_id) {
    try {
      const subscription = await StripeService.getSubscription(userData.subscriber_id);
      if (subscription) {
        const price = subscription.items?.data[0]?.price;
        subscriptionDetails = {
          // A paused subscription is cancelled with a date rather than at period end.
          cancelAtPeriodEnd: subscription.cancel_at_period_end || !!subscription.cancel_at,
          currentPeriodEnd: subscription.current_period_end,
          status: subscription.status,
          interval: price?.recurring?.interval ?? null,
          amount: price?.unit_amount != null ? price.unit_amount / 100 : null,
          pausedUntil:
            subscription.status === 'active' ? (subscription.pause_collection?.resumes_at ?? null) : null,
          paidThrough: pausedPaidThrough(subscription)
        };
      }
    } catch (error) {
      console.error('Error fetching subscription from Stripe:', error);
    }
  } else if (isAppleSubscriber) {
    try {
      const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${userId}`, {
        headers: {
          Authorization: `Bearer ${env.REVENUECAT_API_KEY}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        const entitlement = data?.subscriber?.entitlements?.['Parallel Arabic Premium'];
        if (entitlement?.expires_date) {
          const expiresUnix = Math.floor(new Date(entitlement.expires_date).getTime() / 1000);
          subscriptionDetails = {
            cancelAtPeriodEnd: !!entitlement.unsubscribe_detected_at,
            currentPeriodEnd: expiresUnix,
            status: 'active'
          };
        }
      }
    } catch (error) {
      console.error('Error fetching subscription from RevenueCat:', error);
    }
  }

  // Fetch word statistics by dialect
  const now = Date.now();
  let wordStats = {
    total: 0,
    byDialect: {} as Record<string, { total: number; dueForReview: number; learning: number }>,
    // Learned words due now; never-reviewed words are new, not due (as on /review).
    dueForReview: 0,
    newWords: 0,
    // Words in today's review session: due first, then new, up to the daily limit.
    todaySession: 0,
    learning: 0,
    mastered: 0,
    // Word counts per memory-strength level 0 (new) to 5
    strength: [0, 0, 0, 0, 0, 0],
    // Reviews due on each of the next 7 days (index 0 = tomorrow)
    forecast: [0, 0, 0, 0, 0, 0, 0]
  };

  try {
    const allSavedWords: any[] = [];
    let from = 0;
    const PAGE_SIZE = 1000;
    while (true) {
      const { data, error: pageError } = await supabase
        .from('saved_word')
        .select('dialect, fsrs_state, fsrs_stability, next_review_date')
        .eq('user_id', userId)
        .range(from, from + PAGE_SIZE - 1);
      if (pageError || !data || data.length === 0) break;
      allSavedWords.push(...data);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    const savedWords = allSavedWords;
    const wordsError = null;

    if (!wordsError && savedWords) {
      wordStats.total = savedWords.length;
      
      savedWords.forEach((word) => {
        const dialect = word.dialect || 'egyptian-arabic';
        
        if (!wordStats.byDialect[dialect]) {
          wordStats.byDialect[dialect] = { total: 0, dueForReview: 0, learning: 0 };
        }
        
        wordStats.byDialect[dialect].total++;
        
        const level = masteryLevel(word.fsrs_state ?? 0, word.fsrs_stability);
        wordStats.strength[level]++;
        const isLearning = level > 0 && word.fsrs_stability < MASTERED_STABILITY;
        if (level > 0 && !isLearning) wordStats.mastered++;
        const isNew = (word.fsrs_state ?? 0) === 0;
        if (isNew) wordStats.newWords++;
        const isDueForReview = !isNew && !!word.next_review_date && word.next_review_date <= now;
        const daysAhead = word.next_review_date ? Math.ceil((word.next_review_date - now) / 86400000) : 0;
        if (daysAhead >= 1 && daysAhead <= 7) wordStats.forecast[daysAhead - 1]++;
        
        if (isLearning) {
          wordStats.byDialect[dialect].learning++;
          wordStats.learning++;
        }
        
        if (isDueForReview) {
          wordStats.byDialect[dialect].dueForReview++;
          wordStats.dueForReview++;
        }
      });
      wordStats.todaySession = Math.min(
        userData?.daily_review_limit ?? 20,
        wordStats.dueForReview + wordStats.newWords
      );
    }
  } catch (error) {
    console.error('Error fetching word statistics:', error);
  }

  // Count stories generated by this user
  let storiesGenerated = 0;
  try {
    const { count } = await supabase
      .from('generated_story')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    storiesGenerated = count ?? 0;
  } catch (e) {
    console.error('Error counting generated stories:', e);
  }

  // Count completed lessons
  let lessonsCompleted = 0;
  try {
    const { count } = await supabase
      .from('structured_lesson_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed');
    lessonsCompleted = count ?? 0;
  } catch (e) {
    console.error('Error counting completed lessons:', e);
  }

  // Count completed games
  let gamesPlayed = 0;
  try {
    const { count } = await supabase
      .from('game_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed');
    gamesPlayed = count ?? 0;
  } catch (e) {
    console.error('Error counting completed games:', e);
  }

  const achievements = computeAchievements({
    sentences: user.total_sentences_viewed ?? 0,
    stories: storiesGenerated,
    lessons: lessonsCompleted,
    reviews: user.total_reviews ?? 0,
    games: gamesPlayed,
    longestStreak: user.longest_streak ?? 0,
  });

	return {
    hasActiveSubscription: await getUserHasActiveSubscription(userId ?? ""),
    userGeneratedStories,
    targetDialect: userData?.target_dialect || null,
    learningReason: userData?.learning_reason || null,
    proficiencyLevel: userData?.proficiency_level || null,
    goalLevel: userData?.goal_level || null,
    onboardingCompleted: userData?.onboarding_completed || false,
    dailyReviewLimit: userData?.daily_review_limit ?? 20,
    emailNotificationsEnabled: userData?.email_notifications_enabled ?? true,
    leaderboardOptOut: userData?.leaderboard_opt_out ?? false,
    wordStats,
    user, // Include user for stats component
    subscriptionDetails,
    subscriptionProvider,
    achievements,
    // Apple-only accounts have no email login, and with "Hide My Email" the account sits on a
    // relay address, so signing up again by email creates a second account.
    canAddEmailLogin:
      (session.user.app_metadata?.providers ?? []).includes('apple') &&
      !(session.user.app_metadata?.providers ?? []).includes('email'),
    pendingEmail: session.user.new_email ?? null,
    // Classroom: tutors this learner practises with.
    myClasses: classroomUser(locals)?.id ? await listClassesOfStudent(classroomUser(locals)!.id) : []
	};
};

export const actions: Actions = {
	leaveClass: async ({ request, locals }) => {
		const userId = classroomUser(locals)?.id;
		if (!userId) return { success: false, error: 'You must be logged in.' };
		const row = await getStudentRow(String((await request.formData()).get('id') ?? ''));
		if (!row || row.student_id !== userId || row.status !== 'active') {
			return { success: false, error: 'Class not found.' };
		}
		await updateStudentRow(row.id, { status: 'removed', removed_at: Date.now() });
		return { success: true, leftClass: true };
	},
	updateTargetDialect: async ({ request, locals: { safeGetSession } }) => {
		const { session, user } = await safeGetSession();
		
		if (!session || !user) {
			return {
				success: false,
				error: 'You must be logged in to update your dialect'
			};
		}

		const formData = await request.formData();
		const targetDialect = formData.get('target_dialect') as string;

		// Validate dialect
		if (!isDialect(targetDialect)) {
			return {
				success: false,
				error: 'Invalid dialect selected'
			};
		}

		try {
			const { error: updateError } = await supabase
				.from('user')
				.update({ target_dialect: targetDialect })
				.eq('id', user.id);

			if (updateError) {
				console.error('Error updating target_dialect:', updateError);
				return {
					success: false,
					error: 'Failed to update dialect'
				};
			}

			return {
				success: true,
				targetDialect
			};
		} catch (e) {
			console.error('Exception updating target_dialect:', e);
			return {
				success: false,
				error: 'Something went wrong'
			};
		}
	},
	updateEmailNotifications: async ({ request, locals: { safeGetSession } }) => {
		const { session, user } = await safeGetSession();

		if (!session || !user) {
			return {
				success: false,
				error: 'You must be logged in to update notification settings'
			};
		}

		const formData = await request.formData();
		const enabled = formData.get('email_notifications_enabled') === 'true';

		try {
			const { error: updateError } = await supabase
				.from('user')
				.update({ email_notifications_enabled: enabled })
				.eq('id', user.id);

			if (updateError) {
				console.error('Error updating email_notifications_enabled:', updateError);
				return {
					success: false,
					error: 'Failed to update notification settings'
				};
			}

			return {
				success: true,
				emailNotificationsEnabled: enabled
			};
		} catch (e) {
			console.error('Exception updating email_notifications_enabled:', e);
			return {
				success: false,
				error: 'Something went wrong'
			};
		}
	},
	addEmailLogin: async ({ request, url, locals: { supabase: authClient, safeGetSession } }) => {
		const { session } = await safeGetSession();
		if (!session) {
			return fail(401, { error: 'You must be logged in' });
		}

		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim().toLowerCase();
		const password = String(formData.get('password') ?? '');

		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, { error: 'Enter a valid email address' });
		}
		if (password.length < 6) {
			return fail(400, { error: 'Password must be at least 6 characters' });
		}

		// The new email only takes effect once she clicks the confirmation link, so nobody
		// can attach an address they don't own. The password is set right away.
		const { error } = await authClient.auth.updateUser(
			{ email, password },
			{ emailRedirectTo: `${url.origin}/auth/callback?next=/profile` }
		);

		if (error) {
			if (error.code === 'email_exists' || /already/i.test(error.message)) {
				return fail(409, {
					error:
						'That email already has its own account. Email selmetwa@gmail.com and we’ll merge the two.'
				});
			}
			console.error('addEmailLogin failed:', error);
			return fail(500, { error: error.message });
		}

		return { success: true, pendingEmail: email };
	},
	updateLeaderboardOptOut: async ({ request, locals: { safeGetSession } }) => {
		const { session, user } = await safeGetSession();

		if (!session || !user) {
			return { success: false, error: 'You must be logged in to update this setting' };
		}

		const formData = await request.formData();
		const optOut = formData.get('leaderboard_opt_out') === 'true';

		try {
			const { error: updateError } = await supabase
				.from('user')
				.update({ leaderboard_opt_out: optOut })
				.eq('id', user.id);

			if (updateError) {
				return { success: false, error: 'Failed to update leaderboard setting' };
			}

			return { success: true, leaderboardOptOut: optOut };
		} catch {
			return { success: false, error: 'Something went wrong' };
		}
	},
	updateProficiencyLevel: async ({ request, locals: { safeGetSession } }) => {
		const { session, user } = await safeGetSession();

		if (!session || !user) {
			return {
				success: false,
				error: 'You must be logged in to update your proficiency level'
			};
		}

		const formData = await request.formData();
		const proficiencyLevel = formData.get('proficiency_level') as string;
		const goalLevel = formData.get('goal_level') as string;

		if (!isCefrLevel(proficiencyLevel)) {
			return {
				success: false,
				error: 'Invalid proficiency level'
			};
		}

		// An empty goal means "not set" — the column is nullable.
		if (goalLevel) {
			if (!isCefrLevel(goalLevel)) {
				return {
					success: false,
					error: 'Invalid goal level'
				};
			}

			if (CEFR_LEVELS.indexOf(goalLevel) < CEFR_LEVELS.indexOf(proficiencyLevel)) {
				return {
					success: false,
					error: 'Goal level cannot be below your current level'
				};
			}
		}

		try {
			const { error: updateError } = await supabase
				.from('user')
				.update({ proficiency_level: proficiencyLevel, goal_level: goalLevel || null })
				.eq('id', user.id);

			if (updateError) {
				console.error('Error updating proficiency_level:', updateError);
				return {
					success: false,
					error: 'Failed to update proficiency level'
				};
			}

			return {
				success: true,
				proficiencyLevel,
				goalLevel: goalLevel || null
			};
		} catch (e) {
			console.error('Exception updating proficiency_level:', e);
			return {
				success: false,
				error: 'Something went wrong'
			};
		}
	},
	updateDailyReviewLimit: async ({ request, locals: { safeGetSession } }) => {
		const { session, user } = await safeGetSession();
		
		if (!session || !user) {
			return {
				success: false,
				error: 'You must be logged in to update your daily review limit'
			};
		}

		const formData = await request.formData();
		const dailyReviewLimit = formData.get('daily_review_limit') as string;
		const limit = parseInt(dailyReviewLimit, 10);

		// Validate limit (between 1 and 100)
		if (!dailyReviewLimit || isNaN(limit) || limit < 1 || limit > 100) {
			return {
				success: false,
				error: 'Daily review limit must be between 1 and 100'
			};
		}

		try {
			const { error: updateError } = await supabase
				.from('user')
				.update({ daily_review_limit: limit })
				.eq('id', user.id);

			if (updateError) {
				console.error('Error updating daily_review_limit:', updateError);
				return {
					success: false,
					error: 'Failed to update daily review limit'
				};
			}

			return {
				success: true,
				dailyReviewLimit: limit
			};
		} catch (e) {
			console.error('Exception updating daily_review_limit:', e);
			return {
				success: false,
				error: 'Something went wrong'
			};
		}
	}
};