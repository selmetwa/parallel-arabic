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
}

let plugin: Promise<WidgetDataPlugin> | null = null;
let inFlight = false;

export async function refreshWidget(): Promise<void> {
	if (!isNativeApp() || inFlight) return;
	inFlight = true;
	try {
		plugin ??= import('@capacitor/core').then(({ registerPlugin }) => registerPlugin<WidgetDataPlugin>('WidgetData'));
		const res = await fetch('/api/widget');
		if (!res.ok) return;
		await (await plugin).set({ json: await res.text() });
	} catch {
		// Offline, signed out, or a build without the plugin.
	} finally {
		inFlight = false;
	}
}
