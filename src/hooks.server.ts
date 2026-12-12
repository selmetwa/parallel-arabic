// import * as Sentry from '@sentry/sveltekit';
import { createServerClient } from '@supabase/ssr';
import { redirect, type Handle, type HandleServerError, type RequestEvent } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY } from '$env/static/public';
import { dev } from '$app/environment';
import { getPostHogClient } from '$lib/server/posthog';
import { ALL_DIALECTS } from '$lib/constants/dialects';
import { supabase as supabaseAdmin } from '$lib/supabaseClient';

const DIALECTS = ALL_DIALECTS;

// Who made this request: the authenticated app user's id when known, else PostHog's
// anonymous id and session id that posthog-js sends via tracing_headers.
function getRequestIdentity(event: RequestEvent): { distinctId?: string; sessionId?: string } {
	const userId = event.locals.user?.id;
	const headerDistinctId = event.request.headers.get('x-posthog-distinct-id')?.trim();
	const sessionId = event.request.headers.get('x-posthog-session-id')?.trim();
	return {
		distinctId: userId ? String(userId) : headerDistinctId || undefined,
		sessionId: sessionId || undefined
	};
}

// Bind identity to the whole request so every server-side capture and exception inherits it.
const posthogIdentity: Handle = async ({ event, resolve }) => {
	const posthog = getPostHogClient();
	if (!posthog) return resolve(event);
	const { distinctId, sessionId } = getRequestIdentity(event);
	if (!distinctId) return resolve(event);
	return posthog.withContext({ distinctId, sessionId }, () => resolve(event));
};

const redirects: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;

	// Consolidate the apex domain into www. Search Console shows both indexed
	// separately, which splits ranking signals across duplicate URLs.
	if (!dev && event.url.hostname === 'parallel-arabic.com') {
		const target = new URL(event.url);
		target.hostname = 'www.parallel-arabic.com';
		redirect(308, target.toString());
	}

	// /[dialect]/vocab or /[dialect]/write → /vocabulary?dialect=<dialect>
	// const vocabWriteMatch = pathname.match(
	// 	/^\/(egyptian-arabic|darija|levantine|fusha)\/(vocab|write)(?:\/.*)?$/
	// );
	// if (vocabWriteMatch) {
	// 	redirect(301, `/vocabulary?dialect=${vocabWriteMatch[1]}`);
	// }

	// /[dialect]/generated-stories/[id] → /stories (path mismatch: real route uses /generated_story with underscore)
	if (pathname.includes('/generated-stories/')) {
		redirect(301, '/stories');
	}

	// Dialect-prefixed pages that only exist as global routes
	if (pathname.endsWith('/anki-decks') && DIALECTS.some((d) => pathname.startsWith(`/${d}/`))) {
		redirect(301, '/anki-decks');
	}
	if (pathname === '/darija/sentences') {
		redirect(301, '/sentences');
	}

	return resolve(event);
};

// Sentry.init({
// 	dsn: process.env.SENTRY_DSN,
// 	environment: process.env.SENTRY_ENVIRONMENT,
// 	release: process.env.SENTRY_RELEASE,
// 	sendDefaultPii: true,
// 	tracesSampleRate: 1.0
// });

export const handleError: HandleServerError = async ({ error, event, status, message }) => {
	const posthog = getPostHogClient();
	if (posthog) {
		// Prefer the authenticated user's id (public.user.id, the same id the browser identifies
		// with); the client-controlled header is only the fallback for anonymous visitors.
		const { distinctId: knownDistinctId, sessionId } = getRequestIdentity(event);
		// Never use a shared literal ID, which merges unrelated visitors into one profile.
		const distinctId = knownDistinctId ? knownDistinctId : crypto.randomUUID();
		const options = knownDistinctId ? undefined : { process_person_profile: false };

		posthog.captureException(error, {
			distinctId,
			properties: {
				$session_id: sessionId || undefined,
				status,
				message
			},
			options
		});

		// handleError runs per request, so flush and ignore delivery errors before returning.
		await posthog.flush().catch(() => {});
	}
	console.error(error);
	return { message, status };
};
// export const handleError = Sentry.handleErrorWithSentry();

// Only log in development mode to avoid production overhead
const DEBUG = dev;

const supabase: Handle = async ({ event, resolve }) => {
	/**
	 * Creates a Supabase client specific to this server request.
	 *
	 * The Supabase client gets the Auth token from the request cookies.
	 */
	event.locals.supabase = createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			/**
			 * SvelteKit's cookies API requires `path` to be explicitly set in
			 * the cookie options. Setting `path` to `/` replicates previous/
			 * standard behavior.
			 */
			setAll: (cookiesToSet) => {
				cookiesToSet.forEach(({ name, value, options }) => {
					event.cookies.set(name, value, { ...options, path: '/' });
				});
			}
		}
	});

	/**
	 * Unlike `supabase.auth.getSession()`, which returns the session _without_
	 * validating the JWT, this function also calls `getUser()` to validate the
	 * JWT before returning the session.
	 */
	event.locals.safeGetSession = async () => {
		try {
			const {
				data: { session }
			} = await event.locals.supabase.auth.getSession();

			if (!session) {
				return { session: null, user: null };
			}

			const {
				data: { user },
				error
			} = await event.locals.supabase.auth.getUser();

			if (error) {
				if (DEBUG) console.error('❌ [hooks.server.ts] Error fetching user from auth:', error);
				// JWT validation has failed
				await event.locals.supabase.auth.signOut();
				return { session: null, user: null };
			}

			// query the user from the database
			const { data: realUser, error: realUserError } = await supabaseAdmin
				.from('user')
				.select('*')
				.eq('supabase_auth_id', user?.id)
				.single();

			if (realUserError) {
				if (DEBUG) {
					console.error('❌ [hooks.server.ts] Error fetching user from database:', realUserError);
					console.error('❌ [hooks.server.ts] Database query details:', {
						supabase_auth_id: user?.id,
						errorCode: realUserError.code,
						errorMessage: realUserError.message
					});
				}
				// IMPORTANT: do NOT sign the user out here. This branch fires during
				// first-time sign-in (auth.users exists but public.user has not been
				// created yet by /api/auth/sync), and signing out invalidates the
				// freshly-issued refresh token — breaking the very sync call that
				// would have created the row. Return null so the UI treats them as
				// unauthenticated, but keep the Supabase session alive so /api/auth/sync
				// can finish the work.
				return { session: null, user: null };
			}

			if (!realUser) {
				if (DEBUG)
					console.error('❌ [hooks.server.ts] User not found in database for auth ID:', user?.id);
				// Same reasoning as above — do not sign out.
				return { session: null, user: null };
			}

			return { session, user: realUser };
		} catch (error) {
			if (DEBUG) {
				console.error('❌ [hooks.server.ts] Unexpected error in safeGetSession:', error);
				console.error(
					'❌ [hooks.server.ts] Error stack:',
					error instanceof Error ? error.stack : 'No stack trace'
				);
			}
			return { session: null, user: null };
		}
	};

	return resolve(event, {
		filterSerializedResponseHeaders(name) {
			/**
			 * Supabase libraries use the `content-range` and `x-supabase-api-version`
			 * headers, so we need to tell SvelteKit to pass it through.
			 */
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
};

const authGuard: Handle = async ({ event, resolve }) => {
	const { session, user } = await event.locals.safeGetSession();
	event.locals.session = session;
	event.locals.user = user;

	// Optional: Add route protection logic here
	// if (!event.locals.session && event.url.pathname.startsWith('/private')) {
	//   redirect(303, '/auth')
	// }

	return resolve(event);
};

// Auth helper that maintains compatibility with existing Lucia patterns
const auth: Handle = async ({ event, resolve }) => {
	// Create auth object similar to Lucia's locals.auth for backward compatibility
	event.locals.auth = {
		validate: async () => {
			const { session, user } = await event.locals.safeGetSession();
			if (!session || !user) return null;

			return {
				sessionId: session.access_token,
				user: {
					id: user.id,
					email: user.email || undefined,
					supabase_auth_id: user.supabase_auth_id
				}
			};
		},
		setSession: () => {
			// Session management should be handled client-side with Supabase
		},
		invalidateSession: async () => {
			await event.locals.supabase.auth.signOut();
		}
	};

	return resolve(event);
};

export const handle: Handle = sequence(redirects, supabase, authGuard, auth, posthogIdentity);
// export const handle: Handle = sequence(Sentry.sentryHandle(), redirects, supabase, authGuard, auth);
