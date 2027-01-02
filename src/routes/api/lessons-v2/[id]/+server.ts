import { json } from '@sveltejs/kit';
import { loadLessonV2 } from '$lib/helpers/lesson-file-helper';
import { guidedOnlyLesson, withGuidedSteps } from '$lib/server/guided-lessons';
import { GUIDED_OPEN, guidedEnabledFor } from '$lib/constants/feature-flags';

export const GET = async ({ params, url, locals, setHeaders }) => {
	const { id } = params;
	const dialect = url.searchParams.get('dialect') || 'egyptian-arabic';
	const track = url.searchParams.get('track') === 'speaking' ? 'speaking' : 'lessons';

	// Voice-led lessons have their own URL, so the shared cache never mixes the two versions.
	const wantsGuided = track === 'speaking' && url.searchParams.has('guided');
	const { user } = locals as { user?: { email?: string | null } | null };

	if (!id) {
		return json({ error: 'Lesson ID required' }, { status: 400 });
	}

	try {
		const guided = wantsGuided && guidedEnabledFor(user?.email);
		const written = await loadLessonV2(id, dialect, track);
		const lesson = guided ? (written ? await withGuidedSteps(written, id, dialect) : await guidedOnlyLesson(id, dialect)) : written;
		if (!lesson) {
			return json({ error: 'Lesson not found' }, { status: 404 });
		}

		setHeaders({
			'Cache-Control':
				wantsGuided && !GUIDED_OPEN
					? 'private, no-store'
					: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
		});

		return json(lesson);
	} catch (error) {
		console.error('Error loading v2 lesson:', error);
		return json({ error: 'Failed to load lesson' }, { status: 500 });
	}
};
