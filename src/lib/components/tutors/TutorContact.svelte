<script lang="ts">
	// "Contact <tutor>" and WhatsApp, on the directory card and the profile. The form
	// posts to the action on /tutors from any page, and shows the result itself.
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { MESSAGE_MAX, type ListedTutor } from '$lib/constants/tutors';
	import { trackEvent } from '$lib/analytics';

	let {
		tutor,
		prefill,
		alwaysOpen = false
	}: { tutor: ListedTutor; prefill: { name: string; email: string }; alwaysOpen?: boolean } = $props();

	let open = $state(false);
	let sending = $state(false);
	let sentTo = $state<string | null>(null);
	let error = $state<string | null>(null);

	const showForm = $derived(alwaysOpen || open);
</script>

{#if tutor.canMessage || tutor.hasWhatsapp}
	{#if sentTo}
		<p class="sent" role="status">Message sent. {tutor.firstName} will reply to {sentTo}.</p>
	{:else}
		<div class="actions">
			{#if tutor.canMessage && !alwaysOpen}
				<button
					type="button"
					class="primary"
					aria-expanded={open}
					onclick={() => {
						open = !open;
						if (open) trackEvent('tutor_directory_contact_opened', { tutor: tutor.slug });
					}}
				>
					{open ? 'Close' : `Contact ${tutor.firstName}`}
				</button>
			{/if}
			{#if tutor.hasWhatsapp}
				<a
					class="whatsapp"
					href={resolve('/tutors/[slug]/whatsapp', { slug: tutor.slug })}
					target="_blank"
					rel="nofollow noopener noreferrer"
					onclick={() => trackEvent('tutor_directory_whatsapp_clicked', { tutor: tutor.slug })}
				>
					WhatsApp
				</a>
			{/if}
		</div>

		{#if tutor.canMessage && showForm}
			<form
				class="contact"
				method="POST"
				action="{resolve('/tutors')}?/contact"
				use:enhance={() => {
					sending = true;
					error = null;
					return async ({ result }) => {
						sending = false;
						if (result.type === 'success') {
							sentTo = (result.data?.replyTo as string | undefined) ?? 'your email';
							trackEvent('tutor_directory_message_sent', { tutor: tutor.slug });
						} else if (result.type === 'failure') {
							error = (result.data?.error as string | undefined) ?? "Your message didn't send. Try again.";
						} else {
							error = "Your message didn't send. Try again in a moment.";
						}
					};
				}}
			>
				<h3 class="form-title">Message {tutor.firstName}</h3>
				<input type="hidden" name="tutor" value={tutor.slug} />
				<!-- Honeypot: hidden from people, filled in by bots. -->
				<div class="hp" aria-hidden="true">
					<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off" /></label>
				</div>
				<label>
					<span>Your name</span>
					<input name="name" required maxlength="120" autocomplete="name" value={prefill.name} />
				</label>
				<label>
					<span>Your email</span>
					<input name="email" type="email" required maxlength="255" autocomplete="email" value={prefill.email} />
				</label>
				<label>
					<span>Message</span>
					<textarea
						name="message"
						required
						rows="5"
						maxlength={MESSAGE_MAX}
						placeholder="Your level, what you want to learn, and when you're free for lessons."
					></textarea>
				</label>
				{#if error}<p class="error" role="alert">{error}</p>{/if}
				<p class="privacy">{tutor.firstName} gets your name, email and message, and replies to you by email.</p>
				<button type="submit" class="primary" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>
			</form>
		{/if}
	{/if}
{/if}

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1.5rem;
	}
	.primary {
		padding: 0.7rem 1.2rem;
		border-radius: 0.9rem;
		font-weight: 600;
		color: #fff;
		background: #22c55e;
		box-shadow: 0 4px 0 #15803d;
		transition: transform 0.14s ease, box-shadow 0.14s ease;
	}
	.primary:active:not(:disabled) {
		transform: translateY(4px);
		box-shadow: 0 0 0 #15803d;
	}
	.primary:disabled {
		opacity: 0.7;
	}
	.whatsapp {
		padding: 0.7rem 1.2rem;
		border-radius: 0.9rem;
		border: 2px solid #25d366;
		font-weight: 600;
		color: #128c4a;
	}
	.whatsapp:hover {
		background: rgba(37, 211, 102, 0.1);
	}
	.contact {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		margin-top: 1.25rem;
		padding-top: 1.25rem;
		border-top: 2px solid var(--tile5);
	}
	.form-title {
		font-size: 1rem;
		font-weight: 700;
	}
	.contact label {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.85rem;
		font-weight: 600;
	}
	.contact input,
	.contact textarea {
		padding: 0.6rem 0.75rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-size: 1rem;
		font-weight: 400;
	}
	.contact input:focus,
	.contact textarea:focus {
		outline: none;
		border-color: var(--tile6);
	}
	.contact .primary {
		align-self: flex-start;
	}
	.hp {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	.error {
		color: #d65745;
		font-size: 0.9rem;
		font-weight: 600;
	}
	.privacy {
		font-size: 0.8rem;
		color: var(--text2);
	}
	.sent {
		margin-top: 1.25rem;
		padding: 0.8rem 1rem;
		border-radius: 0.8rem;
		background: rgba(46, 158, 91, 0.12);
		color: #2e9e5b;
		font-weight: 600;
	}
</style>
