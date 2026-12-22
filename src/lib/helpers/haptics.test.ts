import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const impact = vi.fn(async () => {});
const notification = vi.fn(async () => {});

vi.mock('$lib/helpers/is-native-app', () => ({ isNativeApp: () => true }));
vi.mock('@capacitor/haptics', () => ({
	Haptics: { impact, notification, selectionStart: vi.fn(async () => {}), selectionChanged: vi.fn(async () => {}) },
	ImpactStyle: { Light: 'LIGHT', Heavy: 'HEAVY' },
	NotificationType: { Success: 'SUCCESS' }
}));

// The haptics plugin is imported on demand: wait for that import, then for the call after it.
const flush = async () => {
	await vi.dynamicImportSettled();
	await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('haptics', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		impact.mockClear();
		notification.mockClear();
	});
	afterEach(() => vi.useRealTimers());

	it('counts a button tap and a right-answer tap at once as one', async () => {
		const { hapticTap } = await import('./haptics');
		vi.setSystemTime(10_000);
		hapticTap();
		hapticTap();
		await flush();
		expect(impact).toHaveBeenCalledTimes(1);

		vi.setSystemTime(10_200);
		hapticTap();
		await flush();
		expect(impact).toHaveBeenCalledTimes(2);
	});

	it('never skips the success buzz', async () => {
		const { hapticTap, hapticSuccess } = await import('./haptics');
		vi.setSystemTime(20_000);
		hapticTap();
		hapticSuccess();
		await flush();
		expect(notification).toHaveBeenCalledTimes(1);
	});
});
