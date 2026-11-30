import { beforeEach, describe, expect, it, vi } from 'vitest';

const logActivity = vi.fn();
const touchStreak = vi.fn();
vi.mock('$lib/server/activity', () => ({ logActivity }));
vi.mock('$lib/helpers/track-activity', () => ({ touchStreak }));

const { POST } = await import('./+server');

function call(body: unknown, signedIn = true) {
	const user = signedIn ? { id: 'u1' } : null;
	return POST({
		request: new Request('http://x/api/activity', { method: 'POST', body: JSON.stringify(body) }),
		locals: { safeGetSession: async () => ({ session: user && {}, user }) }
	} as never);
}

describe('POST /api/activity', () => {
	beforeEach(() => {
		logActivity.mockClear();
		touchStreak.mockClear();
	});

	it('logs a game round without touching the streak', async () => {
		expect((await call({ kind: 'game' })).status).toBe(200);
		expect(logActivity).toHaveBeenCalledWith('u1', 'game');
		expect(touchStreak).not.toHaveBeenCalled();
	});

	it('logs a watched short and keeps the streak going', async () => {
		expect((await call({ kind: 'watch' })).status).toBe(200);
		expect(logActivity).toHaveBeenCalledWith('u1', 'watch');
		expect(touchStreak).toHaveBeenCalledWith('u1');
	});

	it('rejects other kinds and signed-out requests', async () => {
		expect((await call({ kind: 'speak' })).status).toBe(400);
		expect((await call({ kind: 'watch' }, false)).status).toBe(401);
		expect(logActivity).not.toHaveBeenCalled();
	});
});
