import type { LayoutServerLoad } from './$types'
import { redirect } from '@sveltejs/kit'
import { getUserContext } from '$lib/server/user-context'
import { checkUserSubscription } from '$lib/helpers/subscription'
import { isPaywalled, isPaywallExempt } from '$lib/server/paywall-experiment'
import { isClassroomStudentPath, isTutorAllowedPath } from '$lib/classroom/paths'
import { classroomEnabledFor } from '$lib/constants/feature-flags'

export const load: LayoutServerLoad = async ({ locals, cookies, url }) => {
  // Paywall A/B test. Outside the try so the catch can't swallow the redirect.
  // url.pathname is only read for paywalled users: reading it makes SvelteKit
  // rerun this load on every client-side navigation.
  // Tutor accounts only use Classroom. url.pathname is read only for tutors.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isTutor = (locals as any).user?.account_type === 'tutor'
  if (isTutor && !isTutorAllowedPath(url.pathname)) {
    redirect(303, '/classroom')
  }

  if (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (locals as any).user &&
    !isTutor &&
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    isPaywalled((locals as any).user, checkUserSubscription((locals as any).user)) &&
    !isPaywallExempt(url.pathname) &&
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    !(classroomEnabledFor((locals as any).user?.email) && isClassroomStudentPath(url.pathname, url.searchParams))
  ) {
    redirect(303, '/paywall')
  }

  try {
    const { session, user } = locals
    
    // Fast path: no user = no subscription
    if (!user) {
      return {
        session,
        user,
        cookies: cookies.getAll(),
        isSubscribed: false,
        dbUser: null,
        showOnboarding: false,
        targetDialect: null,
        targetVariety: null
      };
    }

    // Onboarding shows on every page until it is finished: finishing it is what
    // assigns the paywall, so leaving it early must not mean a free account.
    // Subscribers skip it, and so do the paywall's exempt pages (/profile has
    // account deletion). url.pathname is only read for users who still need it.
    const showOnboarding =
      !isTutor &&
      !user.onboarding_completed &&
      !checkUserSubscription(user) &&
      !isPaywallExempt(url.pathname) &&
      !(classroomEnabledFor(user.email) && isClassroomStudentPath(url.pathname, url.searchParams))

    console.log({ user })
    return {
      session,
      user: user,  // Database user for backward compatibility
      cookies: cookies.getAll(),
      showOnboarding: showOnboarding,
      // Subscription, trial, XP and dialect fields (shared with /api/me)
      ...getUserContext(user)
    };
  } catch (error) {
    console.error('❌ [+layout.server.ts] Error in layout load:', error)
    console.error('❌ [+layout.server.ts] Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    
    // Return minimal safe data to prevent complete failure
      return {
        session: null,
        user: null,
        cookies: cookies.getAll(),
        isSubscribed: false,
        dbUser: null,
        showOnboarding: false,
        targetDialect: null,
        targetVariety: null
      };
  }
};