<script lang="ts">
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { widgetStatus } from '$lib/helpers/widget';
	import { trackEvent } from '$lib/analytics';

	/**
	 * Tells app users about the home-screen widget. iOS has no way for an app to add
	 * a widget or ask to, so this explains the long-press. Shown once they've studied
	 * today, only on builds with the widget, and not when one is already added.
	 */
	let { studiedToday }: { studiedToday: boolean } = $props();

	const KEY = 'widgetPromptUntil';
	/** "Not now" asks again after this long; "Got it" never does. */
	const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

	let visible = $state(false);

	onMount(async () => {
		if (Date.now() < Number(localStorage.getItem(KEY) ?? 0)) return;
		const status = await widgetStatus();
		if (status === 'added') {
			localStorage.setItem(KEY, String(Number.MAX_SAFE_INTEGER));
			return;
		}
		if (status === 'none') return;
		visible = true;
		trackEvent('widget_prompt_shown', { status });
	});

	function close(forGood: boolean) {
		visible = false;
		localStorage.setItem(KEY, String(forGood ? Number.MAX_SAFE_INTEGER : Date.now() + SNOOZE_MS));
		trackEvent('widget_prompt_closed', { forGood });
	}
</script>

{#if visible && studiedToday}
	<div
		transition:fly={{ y: 80, duration: 250 }}
		class="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-tile-600 bg-tile-300 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 shadow-2xl"
		role="region"
		aria-label="Add the home-screen widget"
	>
		<div class="mx-auto flex max-w-3xl gap-4">
			<!-- A small picture of the widget -->
			<div class="preview" aria-hidden="true">
				<span class="streak">🔥 5</span>
				<span class="word" dir="rtl">صَباح الخير</span>
				<span class="gloss">good morning</span>
			</div>
			<div class="min-w-0">
				<p class="font-bold leading-tight text-text-300">Put your streak on your home screen</p>
				<p class="mt-1 text-sm text-text-200">
					See your streak and a new word in your dialect every day. Long-press your home screen, tap
					<strong>Edit</strong> in the top-left corner, then <strong>Add Widget</strong>, and search
					<strong>Parallel Arabic</strong>.
				</p>
				<div class="mt-3 flex gap-2">
					<button
						type="button"
						onclick={() => close(true)}
						class="rounded-xl border-2 border-tile-600 bg-brand px-4 py-2 text-sm font-semibold text-white transition-all duration-150 active:scale-95"
					>
						Got it
					</button>
					<button
						type="button"
						onclick={() => close(false)}
						class="rounded-xl border-2 border-tile-600 bg-tile-500 px-4 py-2 text-sm font-semibold text-text-300 transition-all duration-150 hover:bg-tile-600 active:scale-95"
					>
						Not now
					</button>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.preview {
		flex-shrink: 0;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 1.1rem;
		background: #365463;
		color: #fff;
		padding: 0.55rem;
		display: flex;
		flex-direction: column;
		box-shadow: 0 4px 12px rgb(0 0 0 / 0.25);
	}
	.streak {
		font-size: 0.85rem;
		font-weight: 700;
	}
	.word {
		margin-top: auto;
		font-size: 0.95rem;
		font-weight: 600;
		text-align: right;
	}
	.gloss {
		font-size: 0.6rem;
		opacity: 0.8;
		text-align: right;
	}
</style>
