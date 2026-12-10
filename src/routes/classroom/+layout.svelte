<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
</script>

<div class="classroom">
	<header class="bar">
		<div class="bar-inner">
			<a href={resolve('/classroom')} class="brand">
				<img src="/icons/icon-192.png" alt="" width="28" height="28" />
				<span class="brand-name">Classroom</span>
				<span class="beta">Beta</span>
			</a>
			{#if data.tutor}
				<nav class="actions" aria-label="Classroom">
					<a href={resolve('/classroom/inbox')} class="bell" aria-label="Notifications, {data.unread} unread">
						<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
							<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
							<path d="M13.73 21a2 2 0 0 1-3.46 0" />
						</svg>
						{#if data.unread > 0}
							<span class="badge">{data.unread > 99 ? '99+' : data.unread}</span>
						{/if}
					</a>
					<span class="who">{data.tutor.name || data.tutor.email}</span>
					<form method="POST" action="/auth/logout">
						<button type="submit" class="logout">Log out</button>
					</form>
				</nav>
			{/if}
		</div>
	</header>

	<main class="content">
		{#if data.wrongAccount}
			<section class="notice">
				<h1>This is a learner account</h1>
				<p>
					Classroom is for tutors, and tutor accounts use their own email address. Log out and sign
					in with your tutor email, or head back to your lessons.
				</p>
				<div class="notice-actions">
					<form method="POST" action="/auth/logout">
						<button type="submit" class="btn">Log out</button>
					</form>
					<a href={resolve('/')} class="btn btn--quiet">Back to my lessons</a>
				</div>
				<p class="small">
					Want to teach with Classroom? <a href={resolve('/for-tutors')}>Join the tutor beta</a>.
				</p>
			</section>
		{:else}
			{@render children()}
		{/if}
	</main>
</div>

<style>
	.classroom {
		min-height: 100vh;
		background: var(--tile2);
		color: var(--text1);
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 20;
		border-bottom: 1px solid var(--tile4);
		background: var(--tile1);
	}
	.bar-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		max-width: 72rem;
		margin-inline: auto;
		padding: 0.75rem 1rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
	}
	.brand img {
		border-radius: 0.5rem;
	}
	.brand-name {
		font-size: 1.125rem;
	}
	.beta {
		border-radius: 999px;
		border: 1.5px solid var(--brand);
		padding: 0 0.5rem;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-width: 0;
	}
	.bell {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 999px;
		color: var(--text1);
	}
	.bell:hover {
		background: var(--tile3);
	}
	.badge {
		position: absolute;
		top: -0.15rem;
		right: -0.25rem;
		min-width: 1.15rem;
		border-radius: 999px;
		background: #d9443a;
		padding: 0 0.3rem;
		font-size: 0.7rem;
		font-weight: 700;
		line-height: 1.15rem;
		text-align: center;
		color: #fff;
	}
	.who {
		display: none;
		overflow: hidden;
		max-width: 14rem;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9rem;
		color: var(--text2);
	}
	@media (min-width: 640px) {
		.who {
			display: inline;
		}
	}
	.logout {
		border-radius: 999px;
		border: 1.5px solid var(--tile6);
		padding: 0.35rem 0.8rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text1);
	}
	.content {
		max-width: 72rem;
		margin-inline: auto;
		padding: 1.5rem 1rem 4rem;
	}
	.notice {
		max-width: 36rem;
		margin: 3rem auto;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 2rem 1.5rem;
	}
	.notice h1 {
		font-size: 1.6rem;
		font-weight: 700;
	}
	.notice p {
		margin-top: 0.75rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.notice-actions {
		margin-top: 1.5rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.btn {
		display: inline-block;
		border-radius: 999px;
		background: var(--text1);
		padding: 0.7rem 1.25rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn--quiet {
		border: 2px solid var(--tile6);
		background: transparent;
		color: var(--text1);
	}
	.small {
		font-size: 0.9rem;
	}
	.small a {
		font-weight: 600;
		text-decoration: underline;
	}
</style>
