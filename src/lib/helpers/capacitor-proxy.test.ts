/**
 * Capacitor plugins are proxies: every property is a native method, `then` included.
 * A promise that resolves to one calls `plugin.then()` on iOS, which isn't implemented,
 * and never settles. These fakes behave the same, so the old code hangs on them.
 */
import { describe, expect, it, vi } from 'vitest';

function fakePlugin(methods: Record<string, (...args: unknown[]) => unknown>) {
	return new Proxy(
		{},
		{
			get: (_, prop) =>
				methods[String(prop)] ?? (() => new Promise((_, reject) => reject(new Error(`"${String(prop)}()" is not implemented on ios`))))
		}
	);
}

vi.mock('$lib/helpers/is-native-app', () => ({ isNativeApp: () => true }));
vi.mock('$lib/analytics', () => ({ trackEvent: vi.fn() }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('@capacitor/push-notifications', () => ({
	PushNotifications: fakePlugin({ checkPermissions: async () => ({ receive: 'prompt' }) })
}));

const set = vi.fn(async () => {});
vi.mock('@capacitor/core', () => ({
	registerPlugin: () => fakePlugin({ set, installed: async () => ({ installed: true }) })
}));

const settles = <T>(p: Promise<T>) =>
	Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error('never settled')), 500))]);

describe('Capacitor plugins are never resolved through a promise', () => {
	it('reads the push permission', async () => {
		const { pushPermission } = await import('./push-notifications');
		await expect(settles(pushPermission())).resolves.toBe('prompt');
	});

	it('sends the widget its data and reads whether it was added', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => new Response('{"streak":1}')));
		const { refreshWidget, widgetStatus } = await import('./widget');
		await settles(refreshWidget());
		expect(set).toHaveBeenCalledWith({ json: '{"streak":1}' });
		await expect(settles(widgetStatus())).resolves.toBe('added');
		vi.unstubAllGlobals();
	});
});
