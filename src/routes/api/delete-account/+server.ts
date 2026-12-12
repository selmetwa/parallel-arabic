import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { env } from '$env/dynamic/private';
import { StripeService } from '$lib/services/stripe.service';
import { getPostHogClient } from '$lib/server/posthog';
import { appLogger } from '$lib/server/logger';

export const POST: RequestHandler = async ({ locals }) => {
  const { session } = await locals.safeGetSession();
  if (!session) {
    return json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseAuthId = session.user.id;
  const adminSupabase = createClient(PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY ?? '');

  // Fetch user record
  const { data: userData, error: fetchError } = await adminSupabase
    .from('user')
    .select('id, subscriber_id')
    .eq('supabase_auth_id', supabaseAuthId)
    .single();

  if (fetchError && fetchError.code !== 'PGRST116') {
    console.error('[delete-account] Error fetching user:', fetchError);
  }

  // Cancel Stripe subscription if active
  if (userData?.subscriber_id?.startsWith('sub_')) {
    try {
      await StripeService.cancel(userData.subscriber_id);
    } catch (err) {
      console.error('[delete-account] Error cancelling Stripe subscription:', err);
    }
  } else if (userData?.subscriber_id && env.REVENUECAT_API_KEY) {
    // Apple IAP subscription: Apple does not allow programmatic cancellation —
    // the user must cancel in Settings → Subscriptions, and the UI warns them.
    // Best-effort: remove the RevenueCat subscriber record so RC stops tracking
    // this user. The Apple subscription itself continues until they cancel.
    try {
      await fetch(`https://api.revenuecat.com/v1/subscribers/${supabaseAuthId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${env.REVENUECAT_API_KEY}`
        }
      });
    } catch (err) {
      console.error('[delete-account] Error deleting RevenueCat subscriber:', err);
    }
  }

  if (userData?.id) {
    // Delete saved words
    await adminSupabase.from('saved_word').delete().eq('user_id', userData.id);

    // Delete user record
    await adminSupabase.from('user').delete().eq('id', userData.id);
  }

  // Delete Supabase auth user
  const { error: authDeleteError } = await adminSupabase.auth.admin.deleteUser(supabaseAuthId);
  if (authDeleteError) {
    console.error('[delete-account] Error deleting auth user:', authDeleteError);
    return json({ error: 'Failed to delete account' }, { status: 500 });
  }

  const posthog = getPostHogClient();
  if (posthog && userData?.id) {
    posthog.capture({
      distinctId: String(userData.id),
      event: 'account_deleted',
      properties: { had_subscription: !!userData.subscriber_id }
    });
    appLogger.info('account deleted', { had_subscription: !!userData.subscriber_id });
    await posthog.flush().catch(() => {});
  }

  return json({ success: true });
};
