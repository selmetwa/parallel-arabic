import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { supabase } from '$lib/supabaseClient';
import { isTutor, localsUser } from '$lib/server/classroom/access';

/** Pages anyone can open: the sign-up/login hand-offs and invite links. */
const isPublic = (pathname: string) =>
	pathname === '/classroom/signup' || pathname === '/classroom/login' || pathname.startsWith('/classroom/join/');

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const user = localsUser(locals);
	const pathname = url.pathname;

	if (!user) {
		if (!isPublic(pathname)) redirect(303, '/classroom/login');
		return { tutor: null, wrongAccount: false, unread: 0 };
	}

	if (!isTutor(user)) {
		// A learner only belongs here on an invite link.
		return { tutor: null, wrongAccount: !pathname.startsWith('/classroom/join/'), unread: 0 };
	}

	const { count } = await supabase
		.from('classroom_notification')
		.select('id', { head: true, count: 'exact' })
		.eq('user_id', user.id)
		.is('read_at', null);

	return {
		tutor: { id: user.id, name: user.name ?? null, email: user.email ?? null },
		wrongAccount: false,
		unread: count ?? 0
	};
};
