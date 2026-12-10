<script lang="ts">
	import { getDialectInfo } from '$lib/constants/dialects';

	let { dialect }: { dialect: string } = $props();
	const info = $derived(getDialectInfo(dialect));
</script>

<span class="tag" title={info?.name ?? dialect}>
	<span aria-hidden="true">{info?.flag ?? ''}</span>
	{info?.shortName ?? dialect}
</span>

<style>
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--tile5);
		background: var(--tile3);
		padding: 0.1rem 0.55rem;
		font-size: 0.78rem;
		font-weight: 600;
		white-space: nowrap;
		color: var(--text1);
	}
</style>
