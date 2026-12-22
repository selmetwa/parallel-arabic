/**
 * Haptic feedback in the iOS app (Micro Interactions). No-ops on the web.
 *
 * The app loads the live site, so this also runs in binaries built before the
 * haptics plugin was added: there the plugin call rejects, and we ignore it.
 * A faint tick when picking, a light tap on a right answer or a main button, a
 * success buzz at the end of a round or lesson, a bigger one for a level-up or
 * a finished quest. Never anything for a wrong answer.
 * iOS Settings → Sounds & Haptics → System Haptics turns them all off.
 */
import { isNativeApp } from '$lib/helpers/is-native-app';

function withHaptics(run: (h: typeof import('@capacitor/haptics')) => Promise<void>): void {
	if (!isNativeApp()) return;
	import('@capacitor/haptics').then(run).catch(() => {});
}

let selecting = false;
let lastLightAt = 0;

/**
 * Taps and ticks closer together than this count as one: pressing "Check" on a
 * right answer is a button tap and a right-answer tap at once.
 */
const LIGHT_GAP_MS = 150;

function lightAllowed(): boolean {
	const now = Date.now();
	if (now - lastLightAt < LIGHT_GAP_MS) return false;
	lastLightAt = now;
	return true;
}

/** Picking a tile or an answer, flipping a card. */
export function hapticSelect(): void {
	if (!lightAllowed()) return;
	withHaptics(async ({ Haptics }) => {
		// On iOS selectionChanged() does nothing until selectionStart() has made its generator.
		if (!selecting) {
			await Haptics.selectionStart();
			selecting = true;
		}
		await Haptics.selectionChanged();
	});
}

/** A right answer, or a main button. */
export function hapticTap(): void {
	if (!lightAllowed()) return;
	withHaptics(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }));
}

/**
 * Main buttons: the Button component (primary and success), `.primary`, `.cta` and
 * brand-coloured buttons, and anything marked data-haptic="tap". Answer options and
 * tiles are not here; they tick with hapticSelect.
 */
export const MAIN_BUTTON = 'button.primary, .cta, button.bg-brand, [data-haptic="tap"]';

/** A light tap on every main button in the app, from one listener. Returns its remover. */
export function installButtonHaptics(): () => void {
	const onClick = (event: MouseEvent) => {
		const el = (event.target as Element | null)?.closest?.(MAIN_BUTTON);
		if (el && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true') hapticTap();
	};
	document.addEventListener('click', onClick, true);
	return () => document.removeEventListener('click', onClick, true);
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
