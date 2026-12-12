import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { syncSupabaseUserWithDB } from '$lib/helpers/supabase-auth-helpers';
import { supabase as supabaseAdmin } from '$lib/supabaseClient';
import { sendWelcomeEmail } from '$lib/server/email';
import { safeNext, withNewSignup } from '$lib/helpers/safe-next';
import { getPostHogClient } from '$lib/server/posthog';

export const load = async ({ locals: { safeGetSession }, url }) => {
	const { session } = await safeGetSession();

	// If already logged in, send them where they were going
	if (session) {
		redirect(303, safeNext(url.searchParams.get('next')));
	}

	return {};
};

export const actions: Actions = {
	signup: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = formData.get('email') as string;
		const password = formData.get('password') as string;
		const next = safeNext(formData.get('next') as string | null);
		const captchaToken = (formData.get('captchaToken') as string | null) || undefined;

		const { data, error } = await supabase.auth.signUp({
			email,
			password,
			options: { captchaToken }
		});
		if (error) {
			return {
				error: error.message
			};
		}

		// If user was created, sync with our database
		let isNewUser = false;
		if (data.user) {
			try {
				const { data: existingUser, error: selectError } = await supabaseAdmin
					.from('user')
					.select('id')
					.eq('supabase_auth_id', data.user.id)
					.single();

				// Check if this is a new user (doesn't exist in our DB yet)
				// PGRST116 = no rows returned, meaning it's a new user
				isNewUser = !existingUser && selectError?.code === 'PGRST116';

				const syncedUser = await syncSupabaseUserWithDB(data.user);

				// The user isn't authenticated on this request yet, so tag with the app user id.
				const posthog = getPostHogClient();
				if (isNewUser && posthog && syncedUser?.id) {
					posthog.capture({
						distinctId: String(syncedUser.id),
						event: 'user_signed_up',
						properties: { auth_method: 'email_password' }
					});
					await posthog.flush().catch(() => {});
				}

				// Send welcome email to new users (non-blocking)
				const newUserId = data.user?.id;
				if (isNewUser && email && newUserId) {
					sendWelcomeEmail(email, newUserId).catch((error) => {
						console.error('Failed to send welcome email:', error);
						// Don't block signup if email fails
					});
				}
			} catch (syncError) {
				console.error('Failed to sync user to database:', syncError);
				// Note: We don't return an error here because the auth was successful
				// The user sync can be retried on login
			}
		}

		// If it's a new user and they're already authenticated (email confirmation not required),
		// send them back where they came from, with the newSignup flag to trigger onboarding
		if (isNewUser && data.session) {
			throw redirect(303, withNewSignup(next));
		}

		return {
			message: 'Check your email for the confirmation link!'
		};
	}
};
