<script lang="ts">
	// The tutor profile form, for applying (/tutors/apply) and editing (/tutors/edit/[token]).
	// Posts with fetch so the photo can be shrunk in the browser first.
	import { untrack } from 'svelte';
	import { deserialize } from '$app/forms';
	import { DIALECTS } from '$lib/constants/dialects';
	import {
		EMPTY_PROFILE,
		PROFILE_LIMITS as L,
		TUTOR_COUNTRIES,
		TUTOR_CURRENCIES,
		type ProfileFormValues
	} from '$lib/constants/tutors';
	import { resizeImage } from '$lib/utils/resize-image';

	let {
		mode,
		action,
		initial = EMPTY_PROFILE,
		email = '',
		onSaved
	}: {
		mode: 'apply' | 'edit';
		/** The form action URL, e.g. "?/submit". */
		action: string;
		initial?: ProfileFormValues;
		/** Edit mode: shown, not editable. */
		email?: string;
		onSaved: (message: string) => void;
	} = $props();

	const dialects = DIALECTS.filter((d) => d.selectable);
	const CREDENTIALS_EXAMPLE = 'BA in Arabic Language, Cairo University\n5 years teaching Arabic online';

	// The form starts from `initial` once; after that the tutor's typing is the source of truth.
	let headline = $state(untrack(() => initial.headline));
	let about = $state(untrack(() => initial.about));
	let photoBlob = $state<Blob | null>(null);
	let photoPreview = $state<string | undefined>(untrack(() => initial.photoUrl));
	let removePhoto = $state(false);
	let photoError = $state<string | null>(null);
	let error = $state<string | null>(null);
	let sending = $state(false);

	async function pickPhoto(e: Event & { currentTarget: HTMLInputElement }) {
		photoError = null;
		const file = e.currentTarget.files?.[0];
		if (!file) return;
		if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) {
			photoError = 'Use a JPG, PNG or WebP image.';
			return;
		}
		try {
			photoBlob = await resizeImage(file);
			if (photoBlob.size > L.photoMaxBytes) {
				photoBlob = null;
				photoError = 'That image is too large even after shrinking. Try another.';
				return;
			}
			if (photoPreview?.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
			photoPreview = URL.createObjectURL(photoBlob);
			removePhoto = false;
		} catch {
			photoError = "Couldn't read that image. Try a JPG or PNG.";
		}
	}

	function clearPhoto() {
		if (photoPreview?.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
		photoBlob = null;
		photoPreview = undefined;
		removePhoto = true;
	}

	async function submit(e: SubmitEvent & { currentTarget: HTMLFormElement }) {
		e.preventDefault();
		error = null;
		sending = true;
		const body = new FormData(e.currentTarget);
		body.delete('photoFile');
		if (photoBlob) body.set('photo', photoBlob, photoBlob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg');
		if (removePhoto) body.set('removePhoto', 'on');
		try {
			const res = await fetch(action, {
				method: 'POST',
				body,
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await res.text());
			if (result.type === 'success') {
				onSaved(String(result.data?.message ?? 'Saved.'));
			} else if (result.type === 'failure') {
				error = String(result.data?.error ?? 'Something went wrong. Try again.');
			} else {
				error = 'Something went wrong. Try again in a moment.';
			}
		} catch {
			error = "Couldn't send the form. Check your connection and try again.";
		} finally {
			sending = false;
		}
	}
</script>

<form class="profile-form" onsubmit={submit}>
	<!-- Honeypot: hidden from people, filled in by bots. -->
	<div class="hp" aria-hidden="true">
		<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off" /></label>
	</div>

	<fieldset>
		<legend>About you</legend>
		<label>
			<span>Full name</span>
			<input name="name" required maxlength={L.nameMax} autocomplete="name" value={initial.name} />
		</label>
		<label>
			<span>Country</span>
			<select name="country" required value={initial.country}>
				<option value="" disabled>Choose…</option>
				{#each TUTOR_COUNTRIES as c (c)}<option value={c}>{c}</option>{/each}
			</select>
		</label>
		<div class="photo">
			<span class="field-label">Photo <em>(optional)</em></span>
			<div class="photo-row">
				{#if photoPreview}
					<img src={photoPreview} alt="Your profile" class="preview" />
				{:else}
					<span class="preview preview--empty" aria-hidden="true">No photo</span>
				{/if}
				<div class="photo-actions">
					<label class="file-btn">
						{photoPreview ? 'Change photo' : 'Add a photo'}
						<input type="file" name="photoFile" accept="image/jpeg,image/png,image/webp,image/heic" onchange={pickPhoto} />
					</label>
					{#if photoPreview}<button type="button" class="link" onclick={clearPhoto}>Remove</button>{/if}
					<p class="hint">A clear photo of your face. We shrink it before uploading.</p>
				</div>
			</div>
			{#if photoError}<p class="error">{photoError}</p>{/if}
		</div>
	</fieldset>

	<fieldset>
		<legend>What you teach</legend>
		<div>
			<span class="field-label">Dialects</span>
			<div class="checks">
				{#each dialects as d (d.key)}
					<label class="check">
						<input type="checkbox" name="dialects" value={d.key} checked={initial.dialects.includes(d.key)} />
						{d.flag} {d.name}
					</label>
				{/each}
			</div>
		</div>
		<label>
			<span>Headline <em>{headline.length}/{L.headlineMax}</em></span>
			<input
				name="headline"
				required
				minlength={L.headlineMin}
				maxlength={L.headlineMax}
				placeholder="e.g. Egyptian Arabic teacher for beginners, 6 years teaching online"
				bind:value={headline}
			/>
		</label>
		<label>
			<span>How you teach <em>{about.length}/{L.aboutMax}</em></span>
			<textarea
				name="about"
				required
				rows="7"
				minlength={L.aboutMin}
				maxlength={L.aboutMax}
				placeholder="How do your lessons work? Who do you teach best? Leave a blank line between paragraphs."
				bind:value={about}
			></textarea>
		</label>
		<label>
			<span>Qualifications <em>(optional, one per line, up to {L.credentialsMax})</em></span>
			<textarea
				name="credentials"
				rows="4"
				placeholder={CREDENTIALS_EXAMPLE}
				value={initial.credentials}
			></textarea>
		</label>
		<div>
			<span class="field-label">Price per lesson <em>(optional)</em></span>
			<div class="price-row">
				<input name="priceAmount" inputmode="decimal" placeholder="e.g. 15" value={initial.priceAmount} aria-label="Price per lesson" />
				<select name="priceCurrency" value={initial.priceCurrency || 'USD'} aria-label="Currency">
					{#each TUTOR_CURRENCIES as c (c)}<option value={c}>{c}</option>{/each}
				</select>
			</div>
			<p class="hint">Shown on your profile as "$15 / lesson". You agree the final price with each student.</p>
		</div>
	</fieldset>

	<fieldset>
		<legend>How students reach you</legend>
		{#if mode === 'apply'}
			<label>
				<span>Email</span>
				<input name="email" type="email" required maxlength="255" autocomplete="email" />
			</label>
			<p class="hint">Messages from students come here. It's never shown on your profile.</p>
		{:else}
			<p class="hint">Messages from students go to <strong>{email}</strong>.</p>
		{/if}
		<label>
			<span>WhatsApp number <em>(optional, with country code)</em></span>
			<input name="whatsapp" inputmode="tel" placeholder="e.g. 20 10 1234 5678" value={initial.whatsapp} />
		</label>
		<p class="hint">Students get a WhatsApp button. Your number isn't shown on the page.</p>
	</fieldset>

	{#if mode === 'apply'}
		<label class="check consent">
			<input type="checkbox" name="consent" required />
			I agree to my profile being shown publicly on Parallel Arabic, and to students contacting me by email and WhatsApp. My qualifications are accurate.
		</label>
	{/if}

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button type="submit" class="primary" disabled={sending}>
		{sending ? 'Sending…' : mode === 'apply' ? 'Send my profile for review' : 'Save changes'}
	</button>
	{#if mode === 'edit'}<p class="hint">Changes are reviewed before they go live. Your current profile stays up meanwhile.</p>{/if}
</form>

<style>
	.profile-form {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		max-width: 44rem;
	}
	fieldset {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		padding: 1.25rem;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
	}
	legend {
		padding: 0 0.4rem;
		font-weight: 700;
	}
	label,
	.field-label {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.9rem;
		font-weight: 600;
	}
	label > span,
	.field-label {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	em {
		font-style: normal;
		font-weight: 500;
		color: var(--text2);
	}
	input:not([type='checkbox']):not([type='file']),
	select,
	textarea {
		padding: 0.6rem 0.75rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-size: 1rem;
		font-weight: 400;
	}
	input:focus,
	select:focus,
	textarea:focus {
		outline: none;
		border-color: var(--tile6);
	}
	.checks {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 0.4rem;
		margin-top: 0.35rem;
	}
	.check {
		flex-direction: row;
		align-items: flex-start;
		gap: 0.5rem;
		font-weight: 500;
	}
	.check input {
		margin-top: 0.2rem;
	}
	.consent {
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.photo-row {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-top: 0.35rem;
	}
	.preview {
		width: 5rem;
		height: 5rem;
		flex-shrink: 0;
		border-radius: 50%;
		object-fit: cover;
	}
	.preview--empty {
		display: grid;
		place-items: center;
		background: var(--tile5);
		font-size: 0.75rem;
		color: var(--text2);
	}
	.photo-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.9rem;
	}
	.file-btn {
		display: inline-block;
		padding: 0.45rem 0.9rem;
		border-radius: 0.7rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		cursor: pointer;
	}
	.file-btn input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.link {
		font-size: 0.85rem;
		font-weight: 600;
		text-decoration: underline;
		color: var(--text2);
	}
	.price-row {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.35rem;
	}
	.price-row input {
		width: 8rem;
	}
	.hint {
		width: 100%;
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--text2);
	}
	.error {
		color: #d65745;
		font-size: 0.9rem;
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
		padding: 0.8rem 1.3rem;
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
