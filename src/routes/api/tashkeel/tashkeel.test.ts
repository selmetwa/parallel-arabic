import { describe, expect, it, vi, beforeEach } from 'vitest';

const generate = vi.fn();
const cache = new Map<string, unknown>();

vi.mock('$env/dynamic/private', () => ({ env: { GEMINI_API_KEY: 'test' } }));
vi.mock('@google/genai', () => ({ GoogleGenAI: class {} }));
// No PostHog in tests: the Gemini client stays unwrapped and nothing is sent.
vi.mock('$lib/server/posthog', () => ({ getPostHogClient: () => null }));
vi.mock('$lib/utils/gemini-api-retry', () => ({ generateContentWithRetry: (...args: unknown[]) => generate(...args) }));
vi.mock('$lib/server/redis', () => ({
	consumeRateLimit: async () => ({ allowed: true, remaining: 1 }),
	getCached: async (key: string) => cache.get(key) ?? null,
	setCached: async (key: string, value: unknown) => {
		cache.set(key, value);
		return true;
	}
}));

const { POST } = await import('./+server');

function call(body: unknown) {
	const request = new Request('http://x/api/tashkeel', { method: 'POST', body: JSON.stringify(body) });
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return (POST as any)({ request, getClientAddress: () => '1.1.1.1' }) as Promise<Response>;
}

describe('/api/tashkeel', () => {
	beforeEach(() => {
		cache.clear();
		generate.mockReset();
	});

	it('returns generated tashkeel and caches it', async () => {
		generate.mockResolvedValue({ text: JSON.stringify({ vowelled: ['عِيدْ الشُّكْرْ'] }) });
		const res = await call({ dialect: 'egyptian-arabic', texts: [{ arabic: 'عيد الشكر' }] });
		expect((await res.json()).vowelled).toEqual({ 'عيد الشكر': 'عِيدْ الشُّكْرْ' });

		const again = await call({ dialect: 'egyptian-arabic', texts: [{ arabic: 'عيد الشكر' }] });
		expect((await again.json()).vowelled).toEqual({ 'عيد الشكر': 'عِيدْ الشُّكْرْ' });
		expect(generate).toHaveBeenCalledTimes(1);
	});

	it('keeps the original letters when the model respells them', async () => {
		generate.mockResolvedValue({ text: JSON.stringify({ vowelled: ['عَلَى الحِيط.'] }) });
		const res = await call({ dialect: 'egyptian-arabic', texts: [{ arabic: 'علي الحيط' }] });
		expect((await res.json()).vowelled).toEqual({ 'علي الحيط': 'عَلَي الحِيط' });
	});

	it('leaves a word-initial bare alef unmarked', async () => {
		generate.mockResolvedValue({ text: JSON.stringify({ vowelled: ['اَلْجَوّْ'] }) });
		const res = await call({ dialect: 'egyptian-arabic', texts: [{ arabic: 'الجو' }] });
		expect((await res.json()).vowelled).toEqual({ 'الجو': 'الْجَوّْ' });
	});

	it('drops results where the model changed a letter', async () => {
		generate.mockResolvedValue({ text: JSON.stringify({ vowelled: ['عِيدُ الشُّكْرِ يَا'] }) });
		const res = await call({ dialect: 'egyptian-arabic', texts: [{ arabic: 'عيد الشكر' }] });
		expect((await res.json()).vowelled).toEqual({});
	});

	it('rejects an unknown dialect', async () => {
		const res = await call({ dialect: 'klingon', texts: [{ arabic: 'عيد' }] });
		expect(res.status).toBe(400);
	});
});
