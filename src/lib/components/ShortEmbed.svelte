<script lang="ts">
	import type { Short } from '$lib/data/shorts';

	interface Props {
		short: Short;
		/** Small text above the video. */
		label?: string;
	}

	let { short, label = 'Watch and listen' }: Props = $props();
</script>

<section class="mb-8">
	<p class="mb-2 text-center text-sm text-text-200">{label}</p>
	<!-- svelte-ignore a11y_media_has_caption -->
	<video
		class="mx-auto aspect-[9/16] w-full max-w-xs rounded-xl border-2 border-tile-600 bg-tile-400"
		src={short.src}
		poster={short.poster}
		controls
		playsinline
		preload="none"
		aria-label={short.title}
	></video>
</section>
