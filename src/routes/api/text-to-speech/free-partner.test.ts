import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.fn(() => ({ eq: async () => ({}) }));
let allowed = true;

vi.mock('$lib/server/tts', () => ({ synthesizeSpeech: async () => ({ audio: new Uint8Array([1]) }) }));
vi.mock('$lib/server/learner-variety', () => ({ learnerVariety: () => null }));
vi.mock('$lib/helpers/get-user-has-active-subscription', () => ({ getUserHasActiveSubscription: async () => false }));
vi.mock('$lib/server/classroom/store', () => ({ hasClassroomAccess: async () => false }));
vi.mock('$lib/helpers/get-user-tts-count', () => ({ getUserTtsCount: async () => 5 }));
vi.mock('$lib/server/redis', () => ({ consumeRateLimit: async () => ({ allowed, remaining: 0 }) }));
vi.mock('$lib/supabaseClient', () => ({ supabase: { from: () => ({ update }) } }));

const { POST } = await import('./+server');

const speak = (role?: string) =>
	POST({
		request: new Request('http://localhost', { method: 'POST', body: JSON.stringify({ text: 'أهلا', dialect: 'egyptian-arabic', role }) }),
		locals: { auth: { validate: async () => ({ sessionId: 's', user: { id: 'u' } }) } },
		cookies: { get: () => undefined, set: vi.fn() }
	} as never);

describe('a free learner who has used up their audio plays', () => {
	beforeEach(() => {
		allowed = true;
		update.mockClear();
	});

	it('still hears the scene partner, without using a play', async () => {
		expect((await speak('partner-m')).status).toBe(200);
		expect(update).not.toHaveBeenCalled();
	});

	it('gets the paywall for other audio, and for the partner past the daily limit', async () => {
		expect((await speak()).status).toBe(403);
		allowed = false;
		expect((await speak('partner-m')).status).toBe(403);
	});
});
