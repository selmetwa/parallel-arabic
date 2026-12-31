import { describe, expect, it, vi } from 'vitest';
import { GUIDED_EMAILS, GUIDED_OPEN } from '$lib/constants/feature-flags';

vi.mock('$lib/helpers/lesson-file-helper', () => ({
	loadLessonV2: async () => ({ topicId: 'eg-a1-u02', steps: [{ type: 'content' }] })
}));

const { GET } = await import('./[id]/+server');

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
