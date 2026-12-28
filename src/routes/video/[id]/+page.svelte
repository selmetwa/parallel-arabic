<script lang="ts">
	import SyncedTranscriptPlayer from '$lib/components/video/SyncedTranscriptPlayer.svelte';

	let { data } = $props();
</script>

<SyncedTranscriptPlayer video={data.video} subtitle={data.video.dialect_name} />
