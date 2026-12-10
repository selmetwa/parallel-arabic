<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import TutorWaitlistForm from '$lib/components/classroom/TutorWaitlistForm.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let checking = $state(false);
</script>

<section class="card">
	<h1>Create your tutor account</h1>
	<p class="lead">
		Classroom is in beta. Enter the email you used on the waitlist and we'll check that your spot is
		ready.
	</p>

	<form
		method="POST"
		action="?/check"
		class="row"
		use:enhance={() => {
			checking = true;
			return async ({ update }) => {
				await update({ reset: false });
				checking = false;
			};
		}}
	>
		<label class="sr-only" for="tutor-email">Email</label>
		<input
			id="tutor-email"
			type="email"
			name="email"
			required
			autocomplete="email"
			value={form?.email ?? data.email}
			placeholder="you@example.com"
		/>
		<button type="submit" class="btn" disabled={checking}>{checking ? 'Checking…' : 'Continue'}</button>
	</form>
	{#if form?.error}
		<p class="error" role="alert">{form.error}</p>
	{/if}

	{#if form?.status === 'waiting'}
		<div class="note" role="status">
			<strong>You're on the waitlist.</strong> Your spot isn't ready yet. We'll email you as soon as it
			is.
		</div>
	{:else if form?.status === 'unknown'}
		<div class="note" role="status">
			<strong>That email isn't on the waitlist yet.</strong> Join below and we'll let you know when
			your spot is ready.
		</div>
		<div class="waitlist">
			<TutorWaitlistForm source="classroom-signup" />
		</div>
	{/if}

	<p class="small">
		Already have a tutor account? <a href={resolve('/classroom/login')}>Log in</a>
	</p>
</section>

<style>
	.card {
		max-width: 38rem;
		margin: 2rem auto;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 2rem 1.5rem;
	}
	h1 {
		font-size: 1.75rem;
		font-weight: 700;
	}
	.lead {
		margin-top: 0.6rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.row {
		margin-top: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	@media (min-width: 640px) {
		.row {
			flex-direction: row;
		}
	}
	input {
		flex: 1;
		min-width: 0;
		border-radius: 0.75rem;
		border: 2px solid var(--tile6);
		background: var(--tile1);
		padding: 0.75rem 0.9rem;
		font-size: 1rem;
		color: var(--text1);
	}
	.btn {
		border-radius: 999px;
		background: var(--text1);
		padding: 0.75rem 1.4rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn:disabled {
		opacity: 0.7;
	}
	.error {
		margin-top: 0.6rem;
		color: #c0392b;
	}
	.note {
		margin-top: 1.25rem;
		border-radius: 0.9rem;
		background: var(--tile3);
		padding: 0.9rem 1rem;
		line-height: 1.55;
	}
	.waitlist {
		margin-top: 1.25rem;
	}
	.small {
		margin-top: 1.5rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.small a {
		font-weight: 600;
		color: var(--text1);
		text-decoration: underline;
	}
</style>
