import type { HandleClientError } from '@sveltejs/kit';
import posthog from 'posthog-js';
import { env } from '$env/dynamic/public';
import { dev } from '$app/environment';

// import * as Sentry from '@sentry/sveltekit';
// import { PUBLIC_SENTRY_DSN } from '$env/static/public';

// Sentry.init({
// 	dsn: PUBLIC_SENTRY_DSN ?? PUBLIC_SENTRY_DSN,
// 	environment: import.meta.env.MODE,
// 	sendDefaultPii: true,
// 	tracesSampleRate: 1.0,

// 	integrations: [
// 		Sentry.replayIntegration({
// 			maskAllText: true,
// 			blockAllMedia: true
// 		})
// 	],

// 	replaysSessionSampleRate: 0.1,
// 	replaysOnErrorSampleRate: 1.0
// });
// console.log('[Sentry] DSN present:', !!import.meta.env.PUBLIC_SENTRY_DSN);

// Initialize PostHog once when the app starts in the browser
export async function init() {
	const token = env.PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
	// Leave the client uninitialized when the token is missing instead of passing an empty key.
	if (!token) {
		if (dev) {
			console.error(
				'PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once PUBLIC_POSTHOG_PROJECT_TOKEN is configured'
			);
		}
		return;
	}

	posthog.init(token, {
		// /ingest is a Vercel rewrite (vercel.json), so ad blockers don't drop events.
		// It doesn't exist under `vite dev`, so dev talks to PostHog directly.
		api_host: dev ? env.PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com' : '/ingest',
		ui_host: env.PUBLIC_POSTHOG_HOST?.includes('eu.')
			? 'https://eu.posthog.com'
			: 'https://us.posthog.com',
		defaults: '2026-08-30',
		capture_exceptions: true,
		tracing_headers: [window.location.hostname]
	});
}

export const handleError: HandleClientError = async ({ error, status, message }) => {
	if (env.PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()) {
		posthog.captureException(error);
	}
	console.error(error);
	return { message, status };
};
