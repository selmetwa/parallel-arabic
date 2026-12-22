import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { supabase } from '$lib/supabaseClient';
import { ADMIN_ID } from '$env/static/private';
import { getRedisClient } from '$lib/server/redis';
import { apnsConfigured, sendPushes } from '$lib/server/apns';
import { sendTutorApprovedEmail } from '$lib/server/classroom/waitlist';
import { classroomEnabledFor } from '$lib/constants/feature-flags';
import { checkUserSubscription } from '$lib/helpers/subscription';
import { approveProfile, getById, listForReview, rejectProfile, setEditToken, setHidden, toTutor, photoUrl } from '$lib/server/tutors/store';
import { saveTutorContact, tutorContacts } from '$lib/server/tutors/contacts';
import { hashToken, newToken } from '$lib/server/tutors/tokens';
import { sendEditApproved, sendNotApproved, sendProfileApproved } from '$lib/server/tutors/emails';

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

  // Tutor directory: new applications and edits waiting for review.
  const reviewRows = await listForReview();
  const reviewContacts = await tutorContacts(reviewRows.map((r) => r.slug));
  const tutorApplications = reviewRows.map((r) => ({
    id: r.id,
    slug: r.slug,
    status: r.status,
    kind: r.status === 'pending' ? ('new' as const) : ('edit' as const),
    submitted: r.updated_at,
    email: reviewContacts[r.slug]?.email ?? '',
    whatsapp: reviewContacts[r.slug]?.whatsapp ?? '',
    current: toTutor(r),
    // An edit: what the profile would become, photo included.
    proposed: r.pending_changes
      ? {
          ...toTutor({
            ...r,
            name: r.pending_changes.name,
            first_name: r.pending_changes.firstName,
            country: r.pending_changes.country,
            dialects: r.pending_changes.dialects,
            headline: r.pending_changes.headline,
            about: r.pending_changes.about,
            credentials: r.pending_changes.credentials,
            price_amount: r.pending_changes.price?.amount ?? null,
            price_currency: r.pending_changes.price?.currency ?? null,
            photo_path: r.pending_changes.photoPath !== undefined ? r.pending_changes.photoPath : r.photo_path
          }),
          photoUrl: photoUrl(r.pending_changes.photoPath !== undefined ? r.pending_changes.photoPath : r.photo_path),
          whatsapp: r.pending_changes.whatsapp
        }
      : null,
    jobTitle: r.job_title ?? '',
    alumniOf: r.alumni_of ?? '',
    worksFor: r.works_for ?? ''
  }));

  const { data: tutorWaitlist } = await supabase
    .from('tutor_waitlist')
    .select('id, email, name, dialects, students_count, platform, source, created_at, approved_at')
    .order('created_at', { ascending: false });

	return {
		user,
    users,
    tutorWaitlist: (tutorWaitlist ?? []).map((t) => ({ ...t, canApprove: classroomEnabledFor(t.email) })),
    tutorApplications,
    savedWordsCount: (savedWords || []).length,
    userCount: users.length,
    // The flag alone stays true on some lapsed subscriptions; count only live ones.
    subscriberCount: users.filter(u => checkUserSubscription(u)).length
	};
};

// The project has no App.Locals declaration, so `locals.auth` is untyped; narrowed here rather
// than adding more "Property 'auth' does not exist" errors.
type AdminLocals = { auth: { validate(): Promise<{ sessionId?: string; user?: { id?: string } } | null> } };
async function isAdmin(locals: App.Locals): Promise<boolean> {
	const session = await (locals as unknown as AdminLocals).auth.validate();
	return !!session?.sessionId && ADMIN_ID === session?.user?.id;
}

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
	/** Approves a new tutor profile (and emails them their edit link), or an edit to a live one. */
	approveTutorProfile: async ({ locals, request }) => {
		if (!(await isAdmin(locals))) return fail(403, { error: 'Unauthorized' });
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const before = await getById(id);
		if (!before) return fail(404, { error: 'Not found' });
		const field = (k: string) => String(form.get(k) ?? '').trim().slice(0, 160);
		const result = await approveProfile(id, { jobTitle: field('jobTitle'), alumniOf: field('alumniOf'), worksFor: field('worksFor') });
		if (!result) return fail(409, { error: 'Nothing waiting for review, or it changed meanwhile. Reload the page.' });

		const { row, kind } = result;
		// An approved edit can change the WhatsApp number too.
		if (kind === 'edit' && before.pending_changes && before.pending_changes.whatsapp !== undefined) {
			await saveTutorContact(row.slug, { whatsapp: before.pending_changes.whatsapp });
		}
		const email = (await tutorContacts([row.slug]))[row.slug]?.email;
		if (!email) return { tutorApproved: row.slug, emailFailed: true };
		try {
			if (kind === 'new') {
				const token = newToken();
				await setEditToken(row.id, hashToken(token));
				await sendProfileApproved(email, row.first_name, row.slug, token);
			} else {
				await sendEditApproved(email, row.first_name, row.slug);
			}
		} catch (e) {
			console.error('[tutors] approval email failed:', e);
			return { tutorApproved: row.slug, emailFailed: true };
		}
		return { tutorApproved: row.slug };
	},

	/** Rejects a new profile, or discards an edit (the live profile stays), with an optional note. */
	rejectTutorProfile: async ({ locals, request }) => {
		if (!(await isAdmin(locals))) return fail(403, { error: 'Unauthorized' });
		const form = await request.formData();
		const note = String(form.get('note') ?? '').trim().slice(0, 500);
		const result = await rejectProfile(String(form.get('id') ?? ''), note);
		if (!result) return fail(409, { error: 'Nothing waiting for review, or it changed meanwhile. Reload the page.' });
		const email = (await tutorContacts([result.row.slug]))[result.row.slug]?.email;
		if (email) {
			await sendNotApproved(email, result.row.first_name, result.kind, note).catch((e) => console.error('[tutors] rejection email failed:', e));
		}
		return { tutorRejected: result.row.slug };
	},

	/** Takes a live profile out of the directory (the tutor can show it again from their edit link). */
	hideTutorProfile: async ({ locals, request }) => {
		if (!(await isAdmin(locals))) return fail(403, { error: 'Unauthorized' });
		const row = await getById(String((await request.formData()).get('id') ?? ''));
		if (!row || !(await setHidden(row, true))) return fail(409, { error: 'That profile is not live.' });
		return { tutorHidden: row.slug };
	},

	/**
	 * Sends a test push and shows what Apple answered, to check push after a build. Goes to
	 * the admin's own phones, or to the phones of the user id typed in (e.g. a test account).
	 */
	testPush: async ({ locals, request }) => {
		if (!(await isAdmin(locals))) return fail(403, { error: 'Unauthorized' });
		if (!apnsConfigured()) return { push: { error: 'APNS_KEY / APNS_KEY_ID are not set here.', results: [] } };
		const target = String((await request.formData()).get('userId') ?? '').trim() || ADMIN_ID;
		const [{ data: devices }, { count }] = await Promise.all([
			supabase.from('push_device').select('token').eq('user_id', target),
			supabase.from('push_device').select('token', { count: 'exact', head: true })
		]);
		const total = count ?? 0;
		if (!devices?.length) {
			const whose = target === ADMIN_ID ? 'your account' : `user ${target}`;
			return { push: { error: `No phone registered for ${whose} (${total} registered in all). Allow notifications in the app first.`, results: [] } };
		}
		const results = await sendPushes(
			devices.map((d) => ({ token: d.token, title: 'Test notification', body: 'Push works on this phone.', url: '/' }))
		);
		return {
			push: {
				total,
				results: results.map((r) => ({ token: `…${r.token.slice(-8)}`, ok: r.ok, status: r.status, reason: r.reason ?? null }))
			}
		};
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


