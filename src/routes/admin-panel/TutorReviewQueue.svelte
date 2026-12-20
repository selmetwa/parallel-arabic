<script lang="ts">
	// Admin: tutor profiles and edits waiting for review. Approving a new profile publishes it and
	// emails the tutor their private edit link; approving an edit applies it to the live profile.
	import { enhance } from '$app/forms';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { formatLessonPrice, type Tutor } from '$lib/constants/tutors';

	interface Item {
		id: string;
		slug: string;
		status: string;
		kind: 'new' | 'edit';
		submitted: string;
		email: string;
		whatsapp: string;
		current: Tutor;
		proposed: (Tutor & { whatsapp?: string | null }) | null;
		jobTitle: string;
		alumniOf: string;
		worksFor: string;
	}

	let { items }: { items: Item[] } = $props();

	const shown = (item: Item) => item.proposed ?? item.current;
	const dialectNames = (t: Tutor) => t.dialects.map((d) => getDialectInfo(d)?.name ?? d).join(', ');
	const price = (t: Tutor) => (t.price ? formatLessonPrice(t.price) : 'no price');
	/** For edits: whether this field differs from the live profile. */
	const changed = (item: Item, pick: (t: Tutor) => unknown) =>
		item.proposed !== null && JSON.stringify(pick(item.proposed)) !== JSON.stringify(pick(item.current));
	const whatsappChanged = (item: Item) =>
		item.proposed?.whatsapp !== undefined && (item.proposed.whatsapp ?? '') !== item.whatsapp;
</script>

<div id="tutor-applications" class="bg-tile-300 border-2 border-tile-600 p-6 rounded-lg">
	<h2 class="text-lg font-bold text-text-300">Tutor directory: waiting for review ({items.length})</h2>
	<p class="text-text-200 text-sm mt-1">
		New profiles go live when approved, and the tutor gets an email with a private edit link. For edits, the
		live profile stays as it is until you approve. Fields marked <span class="changed-pill">changed</span> differ
		from the live profile.
	</p>

	{#if items.length === 0}
		<p class="text-text-200 text-sm mt-4">Nothing waiting.</p>
	{:else}
		<div class="mt-4 flex flex-col gap-4">
			{#each items as item (item.id)}
				{@const t = shown(item)}
				<article class="review-card">
					<header class="flex items-center gap-3">
						{#if t.photoUrl}
							<img src={t.photoUrl} alt="" class="photo" />
						{:else}
							<span class="photo photo--none">No photo</span>
						{/if}
						<div class="min-w-0">
							<p class="font-bold text-text-300">
								{t.name}
								<span class="kind kind--{item.kind}">{item.kind === 'new' ? 'New profile' : 'Edit'}</span>
							</p>
							<p class="text-sm text-text-200">
								/tutors/{item.slug} · {item.email || 'no email'} · WhatsApp {(item.proposed?.whatsapp ?? item.whatsapp) || 'none'}
								{#if whatsappChanged(item)}<span class="changed-pill">changed</span>{/if}
								· sent {new Date(item.submitted).toLocaleString()}
							</p>
						</div>
					</header>

					<dl class="fields">
						<dt>Headline {#if changed(item, (x) => x.headline)}<span class="changed-pill">changed</span>{/if}</dt>
						<dd>{t.headline}</dd>
						<dt>From · dialects {#if changed(item, (x) => [x.from, x.dialects])}<span class="changed-pill">changed</span>{/if}</dt>
						<dd>{t.from} · {dialectNames(t)}</dd>
						<dt>Price {#if changed(item, (x) => x.price ?? null)}<span class="changed-pill">changed</span>{/if}</dt>
						<dd>{price(t)}</dd>
						<dt>How I teach {#if changed(item, (x) => x.about)}<span class="changed-pill">changed</span>{/if}</dt>
						<dd>{#each t.about as para, i (i)}<p class="para">{para}</p>{/each}</dd>
						<dt>Qualifications {#if changed(item, (x) => x.credentials)}<span class="changed-pill">changed</span>{/if}</dt>
						<dd>
							{#if t.credentials.length}
								<ul class="list-disc pl-5">{#each t.credentials as c (c)}<li>{c}</li>{/each}</ul>
							{:else}
								none
							{/if}
						</dd>
						{#if item.proposed && changed(item, (x) => x.photoUrl ?? null)}
							<dt>Photo <span class="changed-pill">changed</span></dt>
							<dd>{item.proposed.photoUrl ? 'New photo (shown above)' : 'Photo removed'}</dd>
						{/if}
					</dl>

					<div class="actions">
						<form method="POST" action="?/approveTutorProfile" use:enhance class="approve">
							<input type="hidden" name="id" value={item.id} />
							<p class="text-xs text-text-200">
								Optional, for search engines. Only facts from their qualifications:
							</p>
							<div class="grid gap-2 sm:grid-cols-3">
								<input name="jobTitle" placeholder="Job title, e.g. Arabic teacher" value={item.jobTitle} />
								<input name="alumniOf" placeholder="University, e.g. Cairo University" value={item.alumniOf} />
								<input name="worksFor" placeholder="Employer" value={item.worksFor} />
							</div>
							<button type="submit" class="btn btn--approve">{item.kind === 'new' ? 'Approve and publish' : 'Approve changes'}</button>
						</form>
						<form method="POST" action="?/rejectTutorProfile" use:enhance class="reject">
							<input type="hidden" name="id" value={item.id} />
							<input name="note" placeholder="Note to the tutor (optional), e.g. please add your qualifications" />
							<button type="submit" class="btn">{item.kind === 'new' ? 'Reject' : 'Discard changes'}</button>
						</form>
						{#if item.status === 'approved'}
							<form method="POST" action="?/hideTutorProfile" use:enhance>
								<input type="hidden" name="id" value={item.id} />
								<button type="submit" class="btn">Hide live profile</button>
							</form>
						{/if}
					</div>
				</article>
			{/each}
		</div>
	{/if}
</div>

<style>
	.review-card {
		padding: 1rem;
		border-radius: 0.75rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
	}
	.photo {
		width: 3.5rem;
		height: 3.5rem;
		flex-shrink: 0;
		border-radius: 50%;
		object-fit: cover;
	}
	.photo--none {
		display: grid;
		place-items: center;
		background: var(--tile5);
		font-size: 0.65rem;
		color: var(--text2);
	}
	.kind {
		margin-left: 0.4rem;
		padding: 0.05rem 0.5rem;
		border-radius: 999px;
		font-size: 0.7rem;
		font-weight: 700;
	}
	.kind--new {
		background: rgba(46, 158, 91, 0.15);
		color: #2e9e5b;
	}
	.kind--edit {
		background: rgba(14, 165, 233, 0.15);
		color: #0369a1;
	}
	.changed-pill {
		margin-left: 0.3rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		background: rgba(245, 158, 11, 0.2);
		color: #b45309;
		font-size: 0.7rem;
		font-weight: 700;
	}
	.fields {
		display: grid;
		grid-template-columns: minmax(8rem, max-content) 1fr;
		gap: 0.4rem 1rem;
		margin-top: 0.9rem;
		font-size: 0.9rem;
		color: var(--text1);
	}
	.fields dt {
		font-weight: 700;
		color: var(--text2);
	}
	.para + .para {
		margin-top: 0.4rem;
	}
	.actions {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 2px solid var(--tile5);
	}
	.approve,
	.reject {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.reject {
		flex-direction: row;
		flex-wrap: wrap;
	}
	.actions input {
		flex: 1;
		min-width: 12rem;
		padding: 0.45rem 0.6rem;
		border-radius: 0.5rem;
		border: 2px solid var(--tile5);
		background: var(--tile1);
		color: var(--text1);
		font-size: 0.85rem;
	}
	.btn {
		align-self: flex-start;
		padding: 0.4rem 0.9rem;
		border-radius: 0.6rem;
		border: 2px solid var(--tile6);
		background: var(--tile5);
		font-weight: 600;
		font-size: 0.85rem;
	}
	.btn--approve {
		border-color: #15803d;
		background: #22c55e;
		color: #fff;
	}
</style>
