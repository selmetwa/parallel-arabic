<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import DialectTag from '$lib/components/classroom/DialectTag.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let joining = $state(false);
	const nextQuery = $derived(`?next=${encodeURIComponent(data.next)}`);
</script>

<svelte:head><title>Join a class | Parallel Arabic</title></svelte:head>

<section class="card">
	{#if data.state === 'invalid'}
		<h1>This invite link doesn't work</h1>
		<p>It may have been used already or cancelled. Ask your tutor for a new link.</p>
		<a href={resolve('/')} class="btn btn--quiet">Go to Parallel Arabic</a>
	{:else if data.state === 'tutorAccount'}
		<h1>You're signed in as a tutor</h1>
		<p>
			Invite links are for students. To join {data.tutorName}'s class, log out and sign in with your
			learner account.
		</p>
		<form method="POST" action="/auth/logout">
			<button type="submit" class="btn">Log out</button>
		</form>
	{:else}
		<p class="eyebrow">Class invite</p>
		<h1>{data.tutorName} added you to their class</h1>
		{#if data.dialect}<p class="tag-row"><DialectTag dialect={data.dialect} /></p>{/if}
		<p>
			After each class, your tutor uploads the lesson notes. You get a clean sheet of every word and
			grammar point, practice built from that class, and a chat that sticks to what you learned.
			It's free.
		</p>

		{#if data.state === 'loggedOut'}
			<div class="actions">
				<a href="{resolve('/signup')}{nextQuery}" class="btn">Create a free account</a>
				<a href="{resolve('/login')}{nextQuery}" class="btn btn--quiet">I have an account</a>
			</div>
		{:else if data.state === 'member'}
			<p class="note">You're already in this class.</p>
			<a href={resolve('/notes')} class="btn">Go to my classes</a>
		{:else}
			<div class="share">
				<div>
					<h2>{data.tutorName} will see</h2>
					<ul>
						<li>Notes from your classes, uploaded by either of you</li>
						<li>Your answers and scores on the work they assign</li>
						<li>Your chats with the AI Tutor about those classes</li>
					</ul>
				</div>
				<div>
					<h2>They won't see</h2>
					<ul>
						<li>Anything else you do in Parallel Arabic</li>
						<li>Your email address</li>
					</ul>
				</div>
			</div>
			<p class="small">You can leave the class at any time from your profile.</p>
			<form
				method="POST"
				action="?/join"
				use:enhance={() => {
					joining = true;
					return async ({ update }) => {
						await update();
						joining = false;
					};
				}}
			>
				<button type="submit" class="btn" disabled={joining}>
					{joining ? 'Joining…' : `Join ${data.tutorName}'s class`}
				</button>
			</form>
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		{/if}
	{/if}
</section>

<style>
	.card {
		max-width: 40rem;
		margin: 2rem auto;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 2rem 1.5rem;
	}
	.eyebrow {
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--text2);
	}
	h1 {
		margin-top: 0.3rem;
		font-size: 1.75rem;
		font-weight: 700;
		line-height: 1.2;
	}
	p {
		margin-top: 0.75rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.tag-row {
		margin-top: 0.6rem;
	}
	.actions {
		margin-top: 1.5rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.btn {
		display: inline-block;
		margin-top: 1.25rem;
		border-radius: 999px;
		background: var(--text1);
		padding: 0.75rem 1.4rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.actions .btn {
		margin-top: 0;
	}
	.btn--quiet {
		border: 2px solid var(--tile6);
		background: transparent;
		color: var(--text1);
	}
	.btn:disabled {
		opacity: 0.7;
	}
	.share {
		margin-top: 1.5rem;
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 640px) {
		.share {
			grid-template-columns: 1fr 1fr;
		}
	}
	.share > div {
		border-radius: 0.9rem;
		background: var(--tile2);
		padding: 0.9rem 1rem;
	}
	h2 {
		font-size: 0.95rem;
		font-weight: 700;
	}
	ul {
		margin-top: 0.4rem;
		padding-left: 1.1rem;
		list-style: disc;
		line-height: 1.6;
		color: var(--text2);
	}
	.small {
		font-size: 0.875rem;
	}
	.note {
		font-weight: 600;
		color: var(--text1);
	}
	.error {
		color: #c0392b;
	}
</style>
