<script lang="ts">
	let { name, size = 'md' }: { name: string; size?: 'md' | 'lg' } = $props();

	const initials = $derived(
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? '')
			.join('')
	);
</script>

<span class="avatar avatar--{size}" aria-hidden="true">{initials}</span>

<style>
	.avatar {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		border-radius: 50%;
		background: #0ea5e9;
		color: #fff;
		font-weight: 700;
	}
	.avatar--md {
		width: 3.75rem;
		height: 3.75rem;
		font-size: 1.25rem;
	}
	.avatar--lg {
		width: 5.5rem;
		height: 5.5rem;
		font-size: 1.8rem;
	}
</style>
