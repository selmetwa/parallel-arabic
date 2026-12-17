<script lang="ts">
	import Landing from '$lib/components/landing/Landing.svelte';

	let { data } = $props();
</script>

<Landing learners={data.learners} source="about" />
