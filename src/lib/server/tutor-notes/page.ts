import { error, redirect } from '@sveltejs/kit';
import { getTutorLesson, type TutorLessonRow } from './store';

/**
 * A solo note for one of its practice pages (quiz, story, sheet): signed in,
 * subscribed, the owner's own. Class sessions have their own pages.
 */
export async function soloNoteForPage(
	parent: () => Promise<{ session?: unknown; user?: { id: string } | null; isSubscribed?: boolean }>,
	id: string
): Promise<{ row: TutorLessonRow; userId: string }> {
	const { session, user, isSubscribed } = await parent();
	if (!session || !user) redirect(302, '/login');
	if (!isSubscribed) redirect(302, '/notes');
	const row = await getTutorLesson(id, user.id);
	if (!row || row.classroom_student_id) error(404, 'Not found');
	return { row, userId: user.id };
}
