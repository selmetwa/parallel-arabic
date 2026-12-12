import { getPostHogClient } from '$lib/server/posthog';

/**
 * Dedicated logger for PostHog Logs. Only lines emitted through this helper are exported;
 * the app's existing console output is not touched.
 *
 * It only enqueues the record (no await), and the record leaves with the caller's existing
 * `await posthog.flush().catch(() => {})`. Never put secrets, request bodies or user data in attributes.
 */
export const appLogger = {
	info(body: string, attributes?: Record<string, string | number | boolean>) {
		try {
			getPostHogClient()?.logger.info(body, attributes);
		} catch {
			// Logging must never fail the app's own work.
		}
	}
};
