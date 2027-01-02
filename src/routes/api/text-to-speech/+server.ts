import type { RequestHandler } from './$types';
import { synthesizeSpeech } from '$lib/server/tts';
import { PARTNER_VOICE } from '$lib/guided/voices';
import { learnerVariety } from '$lib/server/learner-variety';
import { spellForSpeech } from '$lib/utils/speech-spelling';
import { getUserHasActiveSubscription } from '$lib/helpers/get-user-has-active-subscription';
import { hasClassroomAccess } from '$lib/server/classroom/store';
import { getUserTtsCount } from '$lib/helpers/get-user-tts-count';
import { consumeRateLimit } from '$lib/server/redis';
import { supabase } from '$lib/supabaseClient';

/** When true: only strip Arabic ؟ from text, keep diacritics, no pronunciation mapping. Set in .env.local to test. */
const STRIP_ARABIC_QM_ONLY = false;

const FREE_TTS_LIMIT = 5;

/**
 * A scene partner's replies in a voice-led conversation don't use up those plays, or the
 * free scenario on /tutor would go silent halfway. Enough for two conversations a day.
 */
const FREE_PARTNER_LINES = 20;
const PARTNER_WINDOW_SECONDS = 24 * 60 * 60;

/** How long after completing onboarding its scripted conversation can bypass the TTS paywall. */
const ONBOARDING_BYPASS_WINDOW_MS = 60 * 60 * 1000;

/** Per-browser audio plays allowed before signing in. */
const ANON_TTS_LIMIT = 6;
const ANON_TTS_COOKIE = 'anon_tts_plays';

// Spelling that TTS misreads → spelling that sounds right (per dialect). Exact key match only; no stripping so male/female stay distinct.
const TTS_PRONUNCIATION_FIXES: Record<string, Record<string, string>> = {
	'egyptian-arabic': {
		'إزيك': 'Izzayak',   // male
		'إزيكَ': 'Izzayak',  // male (with fatha)
		'إزيكِ': 'Izzayik'   // female
	}
};

function normalizeForTTS(text: string): string {
	return text.replace(/[؟?]/g, '').trim();
}

/** 1:1 map: only substitute when cleaned text exactly matches a key. No diacritic stripping. */
function applyPronunciationFixes(cleaned: string, dialect: string): string {
	const fixes = TTS_PRONUNCIATION_FIXES[dialect];
	if (!fixes) return cleaned;
	return fixes[cleaned] ?? cleaned;
}

export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	const { sessionId, user } = await locals?.auth?.validate() || {};
	const userId = sessionId && user ? user.id : null;

	const data = await request.json();
	const { text, dialect, context, variety: requestedVariety, role } = data;

	if (!text) {
		return new Response(JSON.stringify({ error: 'Missing required field: text' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	let hasActiveSubscription = false;
	let ttsCount = 0;
	let anonPlays = 0;

	// The onboarding conversation is a fixed, one-time scripted exercise — it
	// shouldn't burn through (or be blocked by) the general free-plays paywall.
	// The bypass only holds for a short window right after the user actually
	// completes onboarding, so it can't be used for unlimited free TTS.
	let isOnboardingBypass = false;
	if (userId && context === 'onboarding') {
		const { data: userRow } = await supabase
			.from('user')
			.select('onboarding_completed_at')
			.eq('id', userId)
			.single();
		const completedAt = userRow?.onboarding_completed_at;
		isOnboardingBypass = !!completedAt && Date.now() - completedAt < ONBOARDING_BYPASS_WINDOW_MS;
	}

	const isPartner = role === 'partner-f' || role === 'partner-m';
	let isFreePartnerLine = false;

	if (!isOnboardingBypass) {
		if (userId) {
			// Paywall check — parallelize for speed
			let inClass = false;
			[hasActiveSubscription, ttsCount, inClass] = await Promise.all([
				getUserHasActiveSubscription(userId),
				getUserTtsCount(userId),
				hasClassroomAccess(userId)
			]);
			// Class work is free, audio included.
			hasActiveSubscription ||= inClass;

			if (!hasActiveSubscription && isPartner) {
				({ allowed: isFreePartnerLine } = await consumeRateLimit(`tts-partner:user:${userId}`, FREE_PARTNER_LINES, PARTNER_WINDOW_SECONDS));
			}

			if (!hasActiveSubscription && !isFreePartnerLine && ttsCount >= FREE_TTS_LIMIT) {
				return new Response(JSON.stringify({
					error: 'Subscription required',
					message: `You've reached the free limit of ${FREE_TTS_LIMIT} audio plays. Subscribe to continue.`,
					requiresSubscription: true,
					ttsCount
				}), {
					status: 403,
					headers: { 'Content-Type': 'application/json' }
				});
			}
		} else {
			// Signed-out visitors get a small per-browser allowance so someone landing
			// on /tutor from search can hear the words in the free scenario steps
			// before being asked to sign up.
			anonPlays = Number(cookies.get(ANON_TTS_COOKIE)) || 0;

			if (anonPlays >= ANON_TTS_LIMIT) {
				return new Response(JSON.stringify({
					error: 'Subscription required',
					message: `You've reached the free limit of ${ANON_TTS_LIMIT} audio plays. Subscribe to continue.`,
					requiresSubscription: true
				}), {
					status: 403,
					headers: { 'Content-Type': 'application/json' }
				});
			}
		}
	}

	try {
		const textForTTS = STRIP_ARABIC_QM_ONLY
			? text.replace(/؟/g, '')
			: // Exact-match fixes first; otherwise spell it the way the dialect says it (geneh, not jeneh).
				spellForSpeech(applyPronunciationFixes(normalizeForTTS(text), dialect), dialect)
					// With its vowels marked, بيك (to a man) comes out "beeki" or "beeka". Here rather than in
					// spellForSpeech, which names the recorded clips.
					.replace(/(?<![ء-ْ])بِ?يك[َْ]?(?![ء-ْ])/g, dialect === 'egyptian-arabic' ? 'بيك' : '$&');

		const { audio: content } = await synthesizeSpeech({
			text: textForTTS,
			dialect,
			variety: learnerVariety(locals, dialect, requestedVariety),
			// Guided lessons: the scene partner has their own voice, the same one as in their recorded lines.
			voice: isPartner ? PARTNER_VOICE[dialect]?.[role === 'partner-m' ? 'm' : 'f'] : undefined
		});

		// Increment counter for free users after successful generation (skipped
		// entirely for the onboarding bypass — those plays don't count against
		// the free quota).
		if (!isOnboardingBypass) {
			if (userId && !hasActiveSubscription && !isFreePartnerLine) {
				await supabase
					.from('user')
					.update({ tts_calls_count: ttsCount + 1 })
					.eq('id', userId);
			} else if (!userId) {
				cookies.set(ANON_TTS_COOKIE, String(anonPlays + 1), {
					path: '/',
					httpOnly: true,
					sameSite: 'lax',
					secure: true,
					maxAge: 60 * 60 * 24 * 30
				});
			}
		}

		return new Response(content, {
			headers: { 'Content-Type': 'audio/mpeg' }
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		console.error('[text-to-speech] Error:', message, err);
		return new Response(JSON.stringify({ error: message }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' }
		});
	}
};
