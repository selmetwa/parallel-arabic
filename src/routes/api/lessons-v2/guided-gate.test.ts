import { describe, expect, it, vi } from 'vitest';
import { GUIDED_EMAILS, GUIDED_OPEN } from '$lib/constants/feature-flags';

vi.mock('$lib/helpers/lesson-file-helper', () => ({
	// Fusha has regular lessons but no written speaking ones.
	loadLessonV2: async (topicId: string, dialect: string, track = 'lessons') =>
		dialect === 'fusha' && track === 'speaking' ? null : { topicId, dialect, steps: [{ type: 'content' }] },
	checkExistingLessonsV2: async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { exists: false }]))
}));

const { GET } = await import('./[id]/+server');
const { existingSpeakingLessons } = await import('$lib/server/guided-lessons');

async function open(query: string, email?: string) {
	const setHeaders = vi.fn();
	const url = new URL(`http://localhost/api/lessons-v2/eg-a1-u02?dialect=egyptian-arabic${query}`);
	const res = await GET({ params: { id: 'eg-a1-u02' }, url, locals: { user: email ? { email } : null }, setHeaders } as never);
	return { type: (await res.json()).steps[0].type, cache: setHeaders.mock.calls[0][0]['Cache-Control'] as string };
}

describe.skipIf(GUIDED_OPEN)('voice-led lessons before launch', () => {
	it('gives listed accounts the voice-led version, never cached', async () => {
		expect(await open('&track=speaking&guided=1', GUIDED_EMAILS[0])).toEqual({ type: 'guided', cache: 'private, no-store' });
	});

	it('gives everyone else the older lesson, even if they ask for it', async () => {
		expect(await open('&track=speaking&guided=1', 'someone@example.com')).toEqual({ type: 'content', cache: 'private, no-store' });
		expect((await open('&track=speaking&guided=1')).type).toBe('content');
	});

	it('keeps the shared, cached URL on the older lesson for listed accounts too', async () => {
		const shared = await open('&track=speaking', GUIDED_EMAILS[0]);
		expect(shared.type).toBe('content');
		expect(shared.cache).toContain('public');
	});
});

describe.runIf(GUIDED_OPEN)('voice-led lessons once open', () => {
	it('gives everyone the voice-led version from the shared cache', async () => {
		const lesson = await open('&track=speaking&guided=1', 'someone@example.com');
		expect(lesson.type).toBe('guided');
		expect(lesson.cache).toContain('public');
	});
});

describe.runIf(GUIDED_OPEN)('a dialect with only voice-led speaking lessons', () => {
	const get = async (id: string, query: string) => {
		const url = new URL(`http://localhost/api/lessons-v2/${id}?dialect=fusha${query}`);
		return GET({ params: { id }, url, locals: { user: null }, setHeaders: vi.fn() } as never);
	};

	it('opens as a speaking lesson, so progress is saved on the speaking track', async () => {
		const lesson = await (await get('base-a1-u02', '&track=speaking&guided=1')).json();
		expect(lesson.track).toBe('speaking');
		expect(lesson.steps[0].type).toBe('guided');
	});

	it('is not found for a unit with no script, or without the voice-led version', async () => {
		expect((await get('base-c1-u01', '&track=speaking&guided=1')).status).toBe(404);
		expect((await get('base-a1-u02', '&track=speaking')).status).toBe(404);
	});

	it('leaves the regular lesson alone', async () => {
		const lesson = await (await get('base-a1-u02', '')).json();
		expect(lesson.track).toBeUndefined();
		expect(lesson.steps[0].type).toBe('content');
	});

	it('lists the units that have a script', async () => {
		expect(await existingSpeakingLessons(['base-a1-u02', 'base-c1-u01'], 'fusha')).toEqual({
			'base-a1-u02': { exists: true },
			'base-c1-u01': { exists: false }
		});
	});
});
