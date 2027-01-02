import { redirect } from '@sveltejs/kit';
import { curriculum } from '$lib/data/curriculum';
import { getCurriculumV2 } from '$lib/data/curriculum-v2';
import { checkExistingLessons, checkExistingLessonsV2, type LessonTrack } from '$lib/helpers/lesson-file-helper';
import { SPEAK_PREFIX, defaultTrack, isSpeakingOnly } from '$lib/constants/lesson-tracks';
import { existingSpeakingLessons } from '$lib/server/guided-lessons';
import { supabase } from '$lib/supabaseClient';
import { isEmailWhitelisted } from '$lib/helpers/subscription';

// Normalize dialect name for file paths (matches lesson-file-helper logic)
function normalizeDialect(dialect: string): string {
	return dialect.toLowerCase().replace(/\s+/g, '-');
}

export const load = async ({ params, parent, url }) => {
	const { dialect } = params;

	// The alphabet module now lives at /alphabet.
	if (dialect.toLowerCase() === 'alphabet') {
		redirect(307, '/alphabet');
	}

	const { session, isSubscribed, user } = await parent();

	// Speaking-track lessons are opened (and resumed) as `speak:<topicId>`.
	const rawLessonId = url.searchParams.get('lessonId');
	const autoOpenLessonId = rawLessonId?.replace(SPEAK_PREFIX, '') ?? null;
	const autoOpenStep = url.searchParams.has('step')
		? parseInt(url.searchParams.get('step')!, 10)
		: null;

	// Check if user is whitelisted
	const isWhitelisted = isEmailWhitelisted(user?.email);

	// Map URL-friendly names to actual dialect names
	const dialectMap: Record<string, string> = {
		darija: 'darija',
		msa: 'fusha',
		fusha: 'fusha',
		levantine: 'levantine',
		egyptian: 'egyptian-arabic',
		'egyptian-arabic': 'egyptian-arabic',
		alphabet: 'alphabet',
		grammar: 'grammar',
		iraqi: 'iraqi',
		khaleeji: 'khaleeji',
		saudi: 'saudi'
	};

	const dialectName = dialectMap[dialect.toLowerCase()] || dialect.toLowerCase();
	const normalizedDialect = normalizeDialect(dialectName);

	// Any dialect with a v2 curriculum uses the new heavy-practice lessons.
	// Dialects without one fall through to the legacy path below, unchanged.
	const v2Curriculum = getCurriculumV2(dialectName);
	if (v2Curriculum) {
		const v2TopicIds = v2Curriculum.flatMap((m) => m.topics.map((t) => t.id));
		const [v2Existing, speakingExisting] = await Promise.all([
			checkExistingLessonsV2(v2TopicIds, dialectName),
			existingSpeakingLessons(v2TopicIds, dialectName)
		]);
		const hasSpeaking = Object.values(speakingExisting).some((info) => info.exists);
		const { data: progressRows } =
			user && session
				? await supabase
						.from('structured_lesson_progress')
						.select('topic_id, status, completed_at')
						.eq('user_id', user.id)
						.eq('dialect', dialectName)
				: { data: null };

		// A lesson link opens its own track; otherwise the URL decides, then their default.
		const trackParam = url.searchParams.get('track');
		const speakingOnly = isSpeakingOnly(dialectName);
		const track: LessonTrack = speakingOnly || rawLessonId?.startsWith(SPEAK_PREFIX)
			? 'speaking'
			: trackParam === 'speaking' || trackParam === 'lessons'
				? trackParam
				: rawLessonId
					? 'lessons'
					: defaultTrack(user, dialectName);

		const existingLessons: Record<string, { exists: boolean }> = {};
		for (const [topicId, info] of Object.entries(track === 'speaking' ? speakingExisting : v2Existing)) {
			existingLessons[topicId] = { exists: info.exists };
		}

		const userProgress: Record<string, { status: string; completed_at?: number }> = {};
		for (const progress of progressRows ?? []) {
			// Each track only sees its own rows: speaking ones are stored as `speak:<topicId>`.
			const isSpeaking = progress.topic_id.startsWith(SPEAK_PREFIX);
			if (isSpeaking !== (track === 'speaking')) continue;
			userProgress[progress.topic_id.replace(SPEAK_PREFIX, '')] = {
				status: progress.status,
				completed_at: progress.completed_at || undefined
			};
		}

		return {
			session,
			isSubscribed,
			hasActiveSubscription: isSubscribed,
			user,
			curriculum: v2Curriculum,
			dialect: dialectName,
			existingLessons,
			userProgress,
			isWhitelisted: isWhitelisted || false,
			autoOpenLessonId,
			autoOpenStep,
			useV2: true,
			track,
			// Shows the Lessons | Speaking tabs, so not where speaking is all there is.
			hasSpeaking: hasSpeaking && !speakingOnly
		};
	}

	// Filter curriculum based on dialect/module type
	let filteredCurriculum = curriculum;
	if (dialectName === 'alphabet') {
		filteredCurriculum = curriculum.filter((m) => m.id === 'module-alphabet');
	} else if (dialectName === 'grammar') {
		filteredCurriculum = curriculum.filter((m) => m.id === 'module-grammar');
	} else {
		// For dialects, exclude alphabet and grammar modules
		filteredCurriculum = curriculum.filter(
			(m) => m.id !== 'module-alphabet' && m.id !== 'module-grammar'
		);
	}

	// Flatten filtered curriculum to get relevant topic IDs
	const allTopicIds = filteredCurriculum.flatMap((m) => m.topics.map((t) => t.id));

	// Check which lessons exist
	const existingLessonsAll = await checkExistingLessons(allTopicIds);

	// Filter to only show lessons that exist for this dialect/module
	// Note: checkExistingLessons returns directory names which are already normalized
	const existingLessons: Record<string, { exists: boolean; dialects?: string[] }> = {};
	for (const [topicId, info] of Object.entries(existingLessonsAll)) {
		if (info.exists && info.dialects) {
			// For alphabet and grammar, check if lesson exists (they're not dialect-specific)
			if (dialectName === 'alphabet' || dialectName === 'grammar') {
				// Check if lesson exists in any dialect (alphabet/grammar lessons might be stored under 'fusha' or a generic location)
				existingLessons[topicId] = {
					exists: true,
					dialects: info.dialects
				};
			} else {
				// For regular dialects, check if this lesson exists for the requested dialect
				// The dialects array contains normalized directory names (e.g., "darija", "egyptian-arabic")
				const existsForDialect = info.dialects.includes(normalizedDialect);
				existingLessons[topicId] = {
					exists: existsForDialect,
					dialects: existsForDialect ? [normalizedDialect] : []
				};
			}
		} else {
			existingLessons[topicId] = { exists: false };
		}
	}

	// Load user progress for this dialect if user is logged in
	const userProgress: Record<string, { status: string; completed_at?: number }> = {};
	if (user && session) {
		const { data: progressData, error: progressError } = await supabase
			.from('structured_lesson_progress')
			.select('topic_id, status, completed_at')
			.eq('user_id', user.id)
			.eq('dialect', dialectName);

		if (!progressError && progressData) {
			for (const progress of progressData) {
				userProgress[progress.topic_id] = {
					status: progress.status,
					completed_at: progress.completed_at || undefined
				};
			}
		}
	}

	return {
		session,
		isSubscribed,
		hasActiveSubscription: isSubscribed,
		user: user,
		curriculum: filteredCurriculum, // Return filtered curriculum
		dialect: dialectName, // Return the actual dialect name (not normalized) for use in API calls
		existingLessons,
		userProgress,
		isWhitelisted: isWhitelisted || false,
		autoOpenLessonId,
		autoOpenStep
	};
};
