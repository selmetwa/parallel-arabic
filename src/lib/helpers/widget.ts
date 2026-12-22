/**
 * Keeps the iOS home-screen widget up to date: fetches /api/widget and hands
 * it to the app's WidgetData plugin (native/ios/App/WidgetDataPlugin.swift),
 * which saves it where the widget reads it and refreshes the widget.
 *
 * The app loads the live site, so this also runs in builds without the plugin:
 * there the call rejects, and we ignore it. No-op on the web.
 */
import { isNativeApp } from '$lib/helpers/is-native-app';

interface WidgetDataPlugin {
	set(options: { json: string }): Promise<void>;
	/** Added after 4.0 (1): rejects on that build. */
	installed(): Promise<{ installed: boolean }>;
}

/**
 * Wrapped in an object: Capacitor plugins are proxies that treat every property as a
 * native method, so a promise resolving to the plugin itself calls `WidgetData.then()`
 * on iOS ("not implemented") and never settles.
 */
let plugin: Promise<{ widget: WidgetDataPlugin }> | null = null;
let inFlight: Promise<void> | null = null;
/** The plugin took data at least once, so this build has the widget. */
let hasWidget = false;

/** Take `.widget` after awaiting; never return the plugin from an async function. */
function getPlugin(): Promise<{ widget: WidgetDataPlugin }> {
	plugin ??= import('@capacitor/core').then(({ registerPlugin }) => ({
		widget: registerPlugin<WidgetDataPlugin>('WidgetData')
	}));
	return plugin;
}

/** Sends the widget fresh data. Calls made while one is running share it. */
export function refreshWidget(): Promise<void> {
	if (!isNativeApp()) return Promise.resolve();
	inFlight ??= (async () => {
		try {
			const res = await fetch('/api/widget');
			if (!res.ok) return;
			await (await getPlugin()).widget.set({ json: await res.text() });
			hasWidget = true;
		} catch {
			// Offline, signed out, or a build without the plugin.
		}
	})().finally(() => (inFlight = null));
	return inFlight;
}

/**
 * 'none': this build has no widget. 'added' / 'not-added': whether one is on the
 * home screen. 'unknown': the build has the widget but can't say (4.0 (1)).
 */
export async function widgetStatus(): Promise<'none' | 'added' | 'not-added' | 'unknown'> {
	if (!isNativeApp()) return 'none';
	try {
		const { installed } = await (await getPlugin()).widget.installed();
		return installed ? 'added' : 'not-added';
	} catch {
		if (!hasWidget) await refreshWidget();
		return hasWidget ? 'unknown' : 'none';
	}
}
