import { GoogleGenAI } from '@google/genai';
import { getPostHogClient } from '$lib/server/posthog';

/**
 * Builds the Gemini client used by every server route.
 *
 * When PostHog is configured, each generateContent call is captured as an `$ai_generation` event.
 * Each client is created per request, so it is one turn: all calls made through it (including
 * retries and fallback models) share one `$ai_trace_id`. The user and the session come from the
 * request's `withContext` (see the posthogIdentity handle in hooks.server.ts). Without a PostHog
 * token the plain Gemini client is returned unchanged.
 */
export function createGeminiClient(apiKey: string): GoogleGenAI {
	const posthog = getPostHogClient();
	if (!posthog) return new GoogleGenAI({ apiKey });

	const client = new GoogleGenAI({ apiKey });
	const traceId = crypto.randomUUID();

	const generateContent = client.models.generateContent.bind(client.models);
	client.models.generateContent = async (params) => {
		const context = posthog.getContext();
		const startedAt = Date.now();
		let response: Awaited<ReturnType<typeof generateContent>> | undefined;
		let isError = false;
		try {
			response = await generateContent(params);
			return response;
		} catch (error) {
			isError = true;
			throw error;
		} finally {
			posthog.capture({
				...(context?.distinctId ? { distinctId: context.distinctId } : {}),
				event: '$ai_generation',
				properties: {
					$ai_trace_id: traceId,
					$ai_session_id: context?.sessionId || traceId,
					$ai_provider: 'gemini',
					$ai_model: params.model,
					$ai_input: params.contents,
					$ai_output_choices: response ? [{ role: 'assistant', content: response.text }] : [],
					$ai_input_tokens: response?.usageMetadata?.promptTokenCount ?? 0,
					$ai_output_tokens: response?.usageMetadata?.candidatesTokenCount ?? 0,
					$ai_latency: (Date.now() - startedAt) / 1000,
					$ai_is_error: isError,
					...(context?.distinctId ? {} : { $process_person_profile: false })
				}
			});
			// Route handlers are torn down per request, so send the queued generation now.
			// Bounded by the client's 2s request timeout; a PostHog failure never fails the call.
			await posthog.flush().catch(() => {});
		}
	};

	return client;
}
