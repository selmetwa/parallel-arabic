<script lang="ts">
	// The tutor's photo, or their initials when they haven't added one.
	let { name, photoUrl, size = 'md' }: { name: string; photoUrl?: string; size?: 'md' | 'lg' } = $props();

	const initials = $derived(
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? '')
			.join('')
	);
</script>

{#if photoUrl}
	<img class="avatar avatar--{size}" src={photoUrl} alt="" loading="lazy" decoding="async" />
{:else}
	<span class="avatar avatar--{size}" aria-hidden="true">{initials}</span>
{/if}

<style>
	.avatar {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		border-radius: 50%;
		background: #0ea5e9;
		color: #fff;
		font-weight: 700;
		object-fit: cover;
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
