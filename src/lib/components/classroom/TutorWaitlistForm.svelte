<script lang="ts">
	import { enhance } from '$app/forms';
	import { DIALECTS } from '$lib/constants/dialects';

	interface Props {
		/** Where the tutor came from: 'for-tutors' | 'about' | 'features'. */
		source: string;
		/** Email field and button only. */
		compact?: boolean;
		/** Light inputs for the brand-blue band. */
		onBrand?: boolean;
	}

	let { source, compact = false, onBrand = false }: Props = $props();

	let status: 'idle' | 'sending' | 'joined' = $state('idle');
	let error = $state('');
	const uid = $props.id();
</script>

{#if status === 'joined'}
	<div class="done" class:on-brand={onBrand} role="status">
		<strong>You're on the list.</strong>
		We'll email you when your spot in the beta is ready.
	</div>
{:else}
	<form
		method="POST"
		action="/for-tutors?/join"
		class="waitlist"
		class:compact
		class:on-brand={onBrand}
		use:enhance={() => {
			status = 'sending';
			error = '';
			return async ({ result }) => {
				if (result.type === 'success') {
					status = 'joined';
				} else {
					status = 'idle';
					error =
						result.type === 'failure' && typeof result.data?.error === 'string'
							? result.data.error
							: 'Something went wrong. Try again in a moment.';
				}
			};
		}}
	>
		<input type="hidden" name="source" value={source} />
		<!-- Honeypot: hidden from people, filled in by bots. -->
		<div class="hp" aria-hidden="true">
			<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off" /></label>
		</div>

		{#if !compact}
			<div class="grid">
				<label class="field">
					<span>Your name <em>(optional)</em></span>
					<input type="text" name="name" autocomplete="name" maxlength="120" />
				</label>
				<label class="field">
					<span>Where you teach <em>(optional)</em></span>
					<input type="text" name="platform" placeholder="iTalki, Preply, a school, privately…" maxlength="120" />
				</label>
				<label class="field">
					<span>How many students <em>(optional)</em></span>
					<select name="students_count">
						<option value="">Choose…</option>
						<option>1–5</option>
						<option>6–15</option>
						<option>16–40</option>
						<option>More than 40</option>
					</select>
				</label>
			</div>
			<fieldset class="dialects">
				<legend>What you teach <em>(optional)</em></legend>
				<div class="chips">
					{#each DIALECTS as d (d.key)}
						<label class="chip">
							<input type="checkbox" name="dialects" value={d.key} />
							<span>{d.shortName}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}

		<div class="row">
			<label class="sr-only" for="{uid}-email">Email</label>
			<input
				id="{uid}-email"
				class="email"
				type="email"
				name="email"
				required
				autocomplete="email"
				placeholder="you@example.com"
				maxlength="255"
			/>
			<button type="submit" class="submit" disabled={status === 'sending'}>
				{status === 'sending' ? 'Joining…' : 'Join the waitlist'}
			</button>
		</div>
		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}
	</form>
{/if}

<style>
	.waitlist {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		width: 100%;
	}
	.hp {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	.grid {
		display: grid;
		gap: 0.9rem;
	}
	@media (min-width: 640px) {
		.grid {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text1);
	}
	em {
		font-style: normal;
		font-weight: 400;
		color: var(--text2);
	}
	input[type='text'],
	.email,
	select {
		width: 100%;
		min-width: 0;
		border-radius: 0.75rem;
		border: 2px solid var(--tile6);
		background: var(--tile1);
		padding: 0.75rem 0.9rem;
		font-size: 1rem;
		color: var(--text1);
	}
	input:focus-visible,
	select:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 1px;
	}
	.dialects {
		border: 0;
		padding: 0;
		margin: 0;
	}
	.dialects legend {
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text1);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		position: relative;
		cursor: pointer;
	}
	.chip input {
		position: absolute;
		opacity: 0;
		inset: 0;
	}
	.chip span {
		display: inline-block;
		border-radius: 999px;
		border: 2px solid var(--tile6);
		padding: 0.4rem 0.9rem;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--text1);
		transition:
			background-color 0.15s ease,
			border-color 0.15s ease;
	}
	.chip input:checked + span {
		border-color: var(--text1);
		background: var(--text1);
		color: var(--tile1);
	}
	.chip input:focus-visible + span {
		outline: 2px solid var(--text1);
		outline-offset: 2px;
	}
	.row {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	@media (min-width: 640px) {
		.row {
			flex-direction: row;
		}
	}
	.submit {
		--lip: color-mix(in srgb, var(--text1) 70%, #000);
		flex-shrink: 0;
		border-radius: 999px;
		padding: 0.85rem 1.5rem;
		font-size: 1rem;
		font-weight: 600;
		background: var(--text1);
		color: var(--tile1);
		box-shadow: 0 3px 0 var(--lip);
		transition: transform 0.15s ease;
	}
	.submit:hover:not(:disabled) {
		transform: translateY(-1px);
	}
	.submit:disabled {
		opacity: 0.7;
	}
	.error {
		font-size: 0.9rem;
		color: #c0392b;
	}
	.done {
		border-radius: 1rem;
		border: 2px solid var(--tile6);
		background: var(--tile2);
		padding: 1rem 1.25rem;
		color: var(--text1);
	}

	/* On the brand-blue closing band. */
	.on-brand .field,
	.on-brand .dialects legend {
		color: #fff;
	}
	.on-brand em {
		color: rgb(255 255 255 / 0.75);
	}
	.on-brand input[type='text'],
	.on-brand .email,
	.on-brand select {
		border-color: rgb(255 255 255 / 0.35);
		background: #fff;
		color: #0b1b2b;
	}
	.on-brand .chip span {
		border-color: rgb(255 255 255 / 0.4);
		color: #fff;
	}
	.on-brand .chip input:checked + span {
		border-color: #fff;
		background: #fff;
		color: var(--brand);
	}
	.on-brand .submit {
		--lip: hsl(200 35% 70%);
		background: #fff;
		color: var(--brand);
	}
	.on-brand .error {
		color: #ffd2cc;
	}
	.done.on-brand {
		border-color: rgb(255 255 255 / 0.4);
		background: rgb(255 255 255 / 0.12);
		color: #fff;
	}
</style>
