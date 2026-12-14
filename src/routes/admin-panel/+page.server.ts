import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { supabase } from '$lib/supabaseClient';
import { ADMIN_ID } from '$env/static/private';
import { getRedisClient } from '$lib/server/redis';
import { sendTutorApprovedEmail } from '$lib/server/classroom/waitlist';
import { classroomEnabledFor } from '$lib/constants/feature-flags';
import { checkUserSubscription } from '$lib/helpers/subscription';

export const load: PageServerLoad = async ({ locals }) => {
	const session = await locals.auth.validate();

  if (!session?.sessionId) {
    throw redirect(302, '/login');
  }

  const userId = session && session?.user?.id || null;
  
  const { data: user, error: userError } = await supabase
    .from('user')
    .select('*')
    .eq('id', userId)
    .single();

  if (userError && userError.code !== 'PGRST116') {
    console.error('Error fetching admin user:', userError);
  }

  const { data: savedWords, error: savedWordsError } = await supabase
    .from('saved_word')
    .select('*')
    .eq('user_id', userId);

  if (savedWordsError) {
    console.error('Error fetching saved words:', savedWordsError);
  }

  // Get all users with their saved words count via separate queries
  const { data: allUsers, error: usersError } = await supabase
    .from('user')
    .select(`
      id,
      email,
      is_subscriber,
      subscriber_id,
      subscription_end_date,
      sentences_viewed,
      verb_conjugation_tenses_viewed,
      auth_provider,
      google_id,
      current_streak,
      longest_streak,
      total_reviews,
      total_sentences_viewed,
      total_stories_viewed,
      total_lessons_viewed,
      total_saved_words,
      total_shorts_viewed,
      reviews_this_week,
      sentences_viewed_this_week,
      stories_viewed_this_week,
      lessons_viewed_this_week,
      saved_words_this_week,
      shorts_viewed_this_week
    `);

  if (usersError) {
    console.error('Error fetching users:', usersError);
  }

  // Get saved words count for each user
  const { data: allSavedWords, error: allSavedWordsError } = await supabase
    .from('saved_word')
    .select('user_id, id');

  if (allSavedWordsError) {
    console.error('Error fetching all saved words:', allSavedWordsError);
  }

  // Combine user data with saved words count
  const usersWithSavedWords = (allUsers || []).map(user => {
    const userSavedWords = (allSavedWords || []).filter(word => word.user_id === user.id);
    return {
      ...user,
      savedWords: userSavedWords.map(word => word.id)
    };
  });

   const users = usersWithSavedWords;

  if (ADMIN_ID !== userId) {
    throw redirect(302, '/')
  }

  const { data: tutorWaitlist } = await supabase
    .from('tutor_waitlist')
    .select('id, email, name, dialects, students_count, platform, source, created_at, approved_at')
    .order('created_at', { ascending: false });

	return {
		user,
    users,
    tutorWaitlist: (tutorWaitlist ?? []).map((t) => ({ ...t, canApprove: classroomEnabledFor(t.email) })),
    savedWordsCount: (savedWords || []).length,
    userCount: users.length,
    // The flag alone stays true on some lapsed subscriptions; count only live ones.
    subscriberCount: users.filter(u => checkUserSubscription(u)).length
	};
};

export const actions: Actions = {
	approveTutor: async ({ locals, request }) => {
		const session = await locals.auth.validate();
		if (!session?.sessionId || ADMIN_ID !== session?.user?.id) {
			return fail(403, { error: 'Unauthorized' });
		}
		const id = String((await request.formData()).get('id') ?? '');
		const { data: entry } = await supabase.from('tutor_waitlist').select('email').eq('id', id).maybeSingle();
		if (!entry || !classroomEnabledFor(entry.email)) {
			return fail(400, { error: 'Classroom is still limited to the beta list (CLASSROOM_EMAILS).' });
		}
		const { data, error } = await supabase
			.from('tutor_waitlist')
			.update({ approved_at: Date.now() })
			.eq('id', id)
			.is('approved_at', null)
			.select('email')
			.maybeSingle();
		if (error) return fail(500, { error: error.message });
		if (!data) return fail(404, { error: 'Already approved or not found' });
		try {
			await sendTutorApprovedEmail(data.email);
		} catch (e) {
			console.error('[waitlist] approval email failed:', e);
			return { approved: true, emailFailed: true };
		}
		return { approved: true };
	},
	flushCache: async ({ locals }) => {
		const session = await locals.auth.validate();
		if (!session?.sessionId || ADMIN_ID !== session?.user?.id) {
			return fail(403, { error: 'Unauthorized' });
		}

		try {
			const client = await getRedisClient();
			if (!client) {
				return fail(500, { error: 'Redis not connected' });
			}
			await client.flushAll();
			return { success: true };
		} catch (e) {
			return fail(500, { error: (e as Error).message });
		}
	}
};


