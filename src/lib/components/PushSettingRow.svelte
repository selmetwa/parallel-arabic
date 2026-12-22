<script lang="ts">
	import { onMount } from 'svelte';
	import { isNativeApp } from '$lib/helpers/is-native-app';
	import { enablePush, pushPermission, type PushPermission } from '$lib/helpers/push-notifications';

	/**
	 * Reminders on this phone (iOS app only). Dismissing the reminder banner used
	 * to leave no way back short of iOS Settings; this row turns them on, or points
	 * to iOS Settings once they've been turned down there.
	 */
	let permission = $state<PushPermission | null>(null);
	let busy = $state(false);

	onMount(async () => {
		if (!isNativeApp()) return;
		permission = await pushPermission();
	});

	async function turnOn() {
		busy = true;
		try {
			await enablePush();
		} catch {
			// Reported to analytics by enablePush; the row shows the state iOS now has.
		}
		permission = await pushPermission();
		busy = false;
	}

	// iOS opens this app's page in Settings for the app-settings: URL.
	function openSettings() {
		window.location.href = 'app-settings:';
	}
</script>

{#if permission}
	<div class="flex items-start justify-between gap-4 pt-2">
		<div class="min-w-0">
			<p class="text-sm font-medium text-text-300">Reminders on this phone</p>
			<p class="text-xs text-text-200 mt-0.5 opacity-80">
				{#if permission === 'granted'}
					On. One a day at most, before your streak ends or when words are ready to review.
				{:else if permission === 'denied'}
					Off. Turn on Notifications for Parallel Arabic in iOS Settings.
				{:else if permission === 'prompt'}
					A reminder before your streak ends and when words are ready to review.
				{:else}
					Update the app from the App Store to get reminders.
				{/if}
			</p>
		</div>
		{#if permission === 'prompt'}
			<button
				type="button"
				onclick={turnOn}
				disabled={busy}
				class="shrink-0 rounded-xl border-2 border-tile-600 bg-brand px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
			>
				Turn on
			</button>
		{:else if permission === 'denied'}
			<button
				type="button"
				onclick={openSettings}
				class="shrink-0 rounded-xl border-2 border-tile-600 bg-tile-500 px-3 py-1.5 text-sm font-semibold text-text-300"
			>
				Open Settings
			</button>
		{/if}
	</div>
{/if}
