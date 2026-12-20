<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let sending = $state(false);
</script>

<div class="tutors-page">
	<header class="head">
		<p class="eyebrow"><a href={resolve('/tutors')}>Tutors</a></p>
		<h1>Edit your tutor profile</h1>
		<p class="lede">Enter the email address your profile uses and we'll send you a private link to edit it.</p>
	</header>

	{#if form && 'message' in form}
		<section class="empty" role="status"><p>{form.message}</p></section>
	{:else}
		<form
			class="request"
			method="POST"
			action="?/request"
			use:enhance={() => {
				sending = true;
				return async ({ update }) => {
					sending = false;
					await update();
				};
			}}
		>
			<div class="hp" aria-hidden="true">
				<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off" /></label>
			</div>
			<label>
				<span>Email</span>
				<input name="email" type="email" required maxlength="255" autocomplete="email" />
			</label>
			{#if form && 'error' in form}<p class="error" role="alert">{form.error}</p>{/if}
			<button type="submit" class="primary" disabled={sending}>{sending ? 'Sending…' : 'Email me a link'}</button>
		</form>
		<p class="teach">Not listed yet? <a href={resolve('/tutors/apply')}>Apply to the directory.</a></p>
	{/if}
</div>

<style>
	.request {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		max-width: 28rem;
		padding: 1.25rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.9rem;
		font-weight: 600;
	}
	input {
		padding: 0.6rem 0.75rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-size: 1rem;
	}
	.error {
		color: #d65745;
		font-weight: 600;
	}
	.hp {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	.primary {
		align-self: flex-start;
		padding: 0.7rem 1.2rem;
		border-radius: 0.9rem;
		font-weight: 600;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
	}
	.primary:disabled {
		opacity: 0.7;
	}
</style>
