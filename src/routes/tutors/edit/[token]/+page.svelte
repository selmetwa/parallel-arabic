<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import TutorProfileForm from '$lib/components/tutors/TutorProfileForm.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let saved = $state<string | null>(null);
</script>

<div class="tutors-page">
	<header class="head">
		<p class="eyebrow"><a href={resolve('/tutors')}>Tutors</a></p>
		<h1>Edit your tutor profile</h1>
	</header>

	{#if !data.valid}
		<section class="empty">
			<h2>This edit link doesn't work any more</h2>
			<p>Each new link replaces the last one. Ask for a fresh link with your email.</p>
			<ul class="empty-links"><li><a href={resolve('/tutors/edit')}>Email me a new link</a></li></ul>
		</section>
	{:else}
		<div class="status-bar">
			{#if data.status === 'approved'}
				<span>Live in the directory: <a href={resolve('/tutors/[slug]', { slug: data.slug })}>see your profile</a></span>
			{:else if data.status === 'hidden'}
				<span>Hidden from the directory</span>
			{:else}
				<span>Waiting for review</span>
			{/if}
			{#if data.hasPendingEdit}<span class="pill">Changes waiting for review</span>{/if}
			{#if data.status === 'approved' || data.status === 'hidden'}
				<form method="POST" action="?/visibility" use:enhance>
					<input type="hidden" name="hide" value={data.status === 'approved' ? 'on' : 'off'} />
					<button type="submit" class="secondary">{data.status === 'approved' ? 'Hide my profile' : 'Show my profile again'}</button>
				</form>
			{/if}
		</div>
		{#if form && 'message' in form}<p class="notice" role="status">{form.message}</p>{/if}
		{#if form && 'error' in form}<p class="notice notice--error" role="alert">{form.error}</p>{/if}

		{#if saved}
			<section class="empty" role="status">
				<h2>Saved</h2>
				<p>{saved}</p>
			</section>
		{:else}
			<TutorProfileForm mode="edit" action="?/save" initial={data.initial} email={data.email} onSaved={(m) => (saved = m)} />
		{/if}
	{/if}
</div>

<style>
	.status-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		max-width: 44rem;
		margin-bottom: 1.25rem;
		padding: 0.8rem 1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		font-weight: 600;
	}
	.status-bar a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.pill {
		padding: 0.15rem 0.6rem;
		border-radius: 999px;
		background: rgba(14, 165, 233, 0.15);
		color: #0369a1;
		font-size: 0.8rem;
	}
	.status-bar form {
		margin-left: auto;
	}
	.secondary {
		padding: 0.4rem 0.85rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		font-size: 0.85rem;
		font-weight: 600;
	}
	.notice {
		max-width: 44rem;
		margin-bottom: 1rem;
		padding: 0.7rem 1rem;
		border-radius: 0.8rem;
		background: rgba(46, 158, 91, 0.12);
		color: #2e9e5b;
		font-weight: 600;
	}
	.notice--error {
		background: rgba(214, 87, 69, 0.12);
		color: #d65745;
	}
</style>
