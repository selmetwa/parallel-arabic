import type { Session, User as SupabaseUser, SupabaseClient } from '@supabase/supabase-js'
import { supabase as supabaseAdmin } from '$lib/supabaseClient'
import { isApprovedTutorEmail } from '$lib/server/classroom/waitlist'
import { classroomEnabledFor } from '$lib/constants/feature-flags'

/**
 * Sync Supabase user with Supabase database
 * Call this after successful authentication to ensure user exists in your user table
 * Uses the service-role client: RLS on public.user blocks the user-scoped client.
 */
export async function syncSupabaseUserWithDB(supabaseUser: SupabaseUser) {
  const supabase = supabaseAdmin
  try {
    // Check if user already exists by supabase_auth_id (for migrated users)
    const { data: existingUser, error: selectError } = await supabase
      .from('user')
      .select('id, email, supabase_auth_id')
      .eq('supabase_auth_id', supabaseUser.id)
      .single()

    if (selectError && selectError.code !== 'PGRST116') { // PGRST116 = no rows returned
      throw selectError
    }

    if (existingUser) {
      // User exists (migrated user), update any changed fields
      const { data: updatedUser, error: updateError } = await supabase
        .from('user')
        .update({
          email: supabaseUser.email!,
          email_verified: 0,
          name: supabaseUser.user_metadata?.full_name || null,
          picture: supabaseUser.user_metadata?.avatar_url || null,
        })
        .eq('supabase_auth_id', supabaseUser.id)
        .select()
        .single()

      if (updateError) {
        throw updateError
      }

      return updatedUser
    } else {
      // No row matched supabase_auth_id. Before inserting, check whether a row
      // already exists for this email — that happens when a previous auth user
      // with the same provider identity (Apple, Google) was deleted but the
      // public.user row was left behind. In that case, re-associate the
      // existing row with the new supabase_auth_id rather than colliding on
      // the unique email constraint.
      const { data: orphanByEmail } = await supabase
        .from('user')
        .select('id, supabase_auth_id')
        .eq('email', supabaseUser.email!)
        .maybeSingle()

      if (orphanByEmail) {
        const { data: rebound, error: rebindError } = await supabase
          .from('user')
          .update({
            supabase_auth_id: supabaseUser.id,
            email_verified: 0,
            name: supabaseUser.user_metadata?.full_name || null,
            picture: supabaseUser.user_metadata?.avatar_url || null,
          })
          .eq('email', supabaseUser.email!)
          .select()
          .single()

        if (rebindError) {
          throw rebindError
        }

        return rebound
      }

      // Create new user in our database (new signup)
      // Generate a custom ID for new users to maintain consistency
      const customUserId = Math.random().toString(36).substring(2, 15)
      // An email approved from the Classroom beta waitlist becomes a tutor account.
      const accountType =
        classroomEnabledFor(supabaseUser.email) && (await isApprovedTutorEmail(supabaseUser.email)) ? 'tutor' : 'learner'

      const { data: newUser, error: insertError } = await supabase
        .from('user')
        .insert({
          id: customUserId,  // Use custom ID format like existing users
          email: supabaseUser.email!,
          email_verified: 0,
          name: supabaseUser.user_metadata?.full_name || null,
          picture: supabaseUser.user_metadata?.avatar_url || null,
          is_subscriber: false,
          auth_provider: 'supabase',
          supabase_auth_id: supabaseUser.id,  // Link to Supabase auth
          sentences_viewed: 0,
          verb_conjugation_tenses_viewed: 0,
          account_type: accountType,
        })
        .select()
        .single()

      if (insertError) {
        throw insertError
      }

      return newUser
    }
  } catch (error) {
    console.error('Error syncing Supabase user with database:', error)
    throw error
  }
}

/**
 * Get user subscription status for Supabase user
 * This integrates with your existing subscription logic
 */
export async function getSupabaseUserSubscriptionStatus(supabaseUser: SupabaseUser, supabase: SupabaseClient) {
  try {
    const { data: user, error } = await supabase
      .from('user')
      .select(`
        id, 
        email, 
        email_verified, 
        name, 
        picture, 
        is_subscriber,
        subscriber_id,
        subscription_end_date,
        supabase_auth_id
      `)
      .eq('supabase_auth_id', supabaseUser.id)
      .single()

    if (error && error.code !== 'PGRST116') {
      throw error
    }

    if (!user) {
      // User doesn't exist in our DB yet, sync them
      await syncSupabaseUserWithDB(supabaseUser)
      return {
        isSubscribed: false,
        user: null
      }
    }

    // Use your existing subscription logic
    const subscriptionEndDate = user.subscription_end_date ? new Date(user.subscription_end_date) : null
    const isSubscribed = !!(                         
      user.is_subscriber ||                           
      (subscriptionEndDate && new Date() < subscriptionEndDate)
    )

    return {
      isSubscribed,
      user
    }
  } catch (error) {
    console.error('Error getting Supabase user subscription status:', error)
    return {
      isSubscribed: false,
      user: null
    }
  }
}

/**
 * Middleware helper to check Supabase authentication
 * Use this in protected routes
 */
export function requireSupabaseAuth(session: Session | null) {
  if (!session) {
    throw new Error('Authentication required')
  }
  return session
}

/**
 * Convert Supabase session to format compatible with existing auth checks
 * This helps with gradual migration
 */
export function convertSupabaseSessionToLegacyFormat(session: Session | null) {
  if (!session) return null

  return {
    user: {
      userId: session.user.id,
      email: session.user.email,
      emailVerified: !!session.user.email_confirmed_at
    }
  }
}
