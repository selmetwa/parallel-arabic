import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { updateTutorPractice } from '$lib/server/tutor-notes/store';
import { addResult, practiceResult, type PracticeKind } from '$lib/helpers/tutor-notes-practice';
import type { ResultItem } from '$lib/classroom/metrics';
import { trackActivitySimple } from '$lib/helpers/track-activity';

const KINDS: PracticeKind[] = ['quiz', 'story', 'game'];
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 300) : '');

/** Records a quiz, story or game played from these notes: `{ kind, items: ResultItem[] }`. */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const body = await request.json().catch(() => ({}));
	if (!KINDS.includes(body.kind)) return json({ error: 'Unknown kind' }, { status: 400 });
	if (!Array.isArray(body.items) || !body.items.length) return json({ error: 'No answers' }, { status: 400 });

	const items: ResultItem[] = body.items.slice(0, 50).map((i: Record<string, unknown>) => ({
		prompt: text(i?.prompt),
		expected: text(i?.expected),
		given: text(i?.given),
		correct: i?.correct === true,
		words: Array.isArray(i?.words) ? (i.words as unknown[]).slice(0, 20).map(text) : []
	}));
	const result = practiceResult(body.kind, items);
	const saved = await updateTutorPractice(params.id, auth.userId, (p) => addResult(p, result));
	if (!saved) return json({ error: 'Not found' }, { status: 404 });
	// A story read to the end counts toward the day's stories, like any other.
	if (body.kind === 'story') trackActivitySimple(auth.userId, 'story', 1).catch(() => {});
	return json({ score: result.score, total: result.total });
};
