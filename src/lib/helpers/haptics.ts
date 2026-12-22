/**
 * Haptic feedback in the iOS app (Micro Interactions). No-ops on the web.
 *
 * The app loads the live site, so this also runs in binaries built before the
 * haptics plugin was added: there the plugin call rejects, and we ignore it.
 * Only for good results and selections: a faint tick when picking, a light tap
 * on a right answer, a success buzz at the end of a round or lesson, a bigger
 * one for a level-up or a finished quest. Never on a wrong answer.
 * iOS Settings → Sounds & Haptics → System Haptics turns them all off.
 */
import { isNativeApp } from '$lib/helpers/is-native-app';

function withHaptics(run: (h: typeof import('@capacitor/haptics')) => Promise<void>): void {
	if (!isNativeApp()) return;
	import('@capacitor/haptics').then(run).catch(() => {});
}

let selecting = false;

/** Picking a tile or an answer, flipping a card. */
export function hapticSelect(): void {
	withHaptics(async ({ Haptics }) => {
		// On iOS selectionChanged() does nothing until selectionStart() has made its generator.
		if (!selecting) {
			await Haptics.selectionStart();
			selecting = true;
		}
		await Haptics.selectionChanged();
	});
}

/** A right answer. */
export function hapticTap(): void {
	withHaptics(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }));
}

/** A round, lesson or conversation finished. */
export function hapticSuccess(): void {
	withHaptics(({ Haptics, NotificationType }) =>
		Haptics.notification({ type: NotificationType.Success })
	);
}

/** A level-up, a finished quest. */
export function hapticCelebrate(): void {
	withHaptics(async ({ Haptics, ImpactStyle, NotificationType }) => {
		await Haptics.impact({ style: ImpactStyle.Heavy });
		await new Promise((resolve) => setTimeout(resolve, 120));
		await Haptics.notification({ type: NotificationType.Success });
	});
}
