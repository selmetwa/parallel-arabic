<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { DIALECTS } from '$lib/constants/dialects';
	import DialectTag from '$lib/components/classroom/DialectTag.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let adding = $state(false);
	let copied = $state('');
	let emailFor = $state('');

	const inviteUrl = (token: string) => `${page.url.origin}/classroom/join/${token}`;

	async function copy(token: string) {
		try {
			await navigator.clipboard.writeText(inviteUrl(token));
			copied = token;
			setTimeout(() => (copied = ''), 2000);
		} catch {
			copied = '';
		}
	}

	const fmt = (ms: number | null) =>
		ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '–';
</script>

<svelte:head><title>Classroom | Parallel Arabic</title></svelte:head>

{#if data.tutor && !data.tutor.name}
	<section class="panel">
		<h1 class="h1">Welcome to Classroom</h1>
		<p class="muted">What should your students see as your name?</p>
		<form method="POST" action="?/setName" use:enhance class="inline-form">
			<label class="sr-only" for="tutor-name">Your name</label>
			<input id="tutor-name" name="name" required maxlength="80" placeholder="e.g. Ustaz Ahmed" />
			<button class="btn" type="submit">Save</button>
		</form>
		{#if form && 'error' in form && form.error}<p class="error">{form.error}</p>{/if}
	</section>
{:else}
	<div class="head">
		<div>
			<h1 class="h1">Your class</h1>
			<p class="muted">
				{data.students.length}
				{data.students.length === 1 ? 'student' : 'students'}
			</p>
		</div>
		<button type="button" class="btn" onclick={() => (adding = !adding)} aria-expanded={adding}>
			{adding ? 'Close' : '+ Add student'}
		</button>
	</div>

	{#if adding}
		<section class="panel">
			<h2 class="h2">Add a student</h2>
			<form
				method="POST"
				action="?/addStudent"
				class="add-form"
				use:enhance={() =>
					async ({ update, result }) => {
						await update();
						if (result.type === 'success') adding = false;
					}}
			>
				<label class="field">
					<span>Name</span>
					<input name="name" required maxlength="80" placeholder="Sarah" />
				</label>
				<label class="field">
					<span>Dialect</span>
					<select name="dialect" required>
						{#each DIALECTS.filter((d) => d.selectable) as d (d.key)}
							<option value={d.key}>{d.flag} {d.name}</option>
						{/each}
					</select>
				</label>
				<label class="field">
					<span>Email <em>(optional, to send the invite)</em></span>
					<input name="email" type="email" placeholder="sarah@example.com" />
				</label>
				<button class="btn" type="submit">Add</button>
			</form>
			<p class="muted small">
				You can upload class notes and assign work right away. They show up for your student once
				they join.
			</p>
		</section>
	{/if}

	{#if form && 'added' in form && form.added}
		{@const added = form.added}
		<section class="panel success" role="status">
			<p>
				<strong>{added.name}</strong> is in your class.
				{added.emailed ? 'We emailed them the invite.' : 'Send them this link to join:'}
			</p>
			<div class="link-row">
				<code>{inviteUrl(added.token)}</code>
				<button type="button" class="btn btn--small" onclick={() => copy(added.token)}>
					{copied === added.token ? 'Copied' : 'Copy link'}
				</button>
			</div>
		</section>
	{/if}
	{#if form && 'error' in form && form.error}<p class="error">{form.error}</p>{/if}

	{#if data.students.length === 0}
		<section class="empty">
			<h2 class="h2">No students yet</h2>
			<p class="muted">
				Add a student, upload the doc from your last class, and assign their first practice.
			</p>
		</section>
	{:else}
		<ul class="list">
			{#each data.students as s (s.id)}
				<li class="row">
					<a href={resolve('/classroom/students/[id]', { id: s.id })} class="row-main">
						<span class="name">{s.name}</span>
						<DialectTag dialect={s.dialect} />
						{#if s.status === 'pending'}<span class="status">Invited</span>{/if}
					</a>
					<dl class="stats">
						<div><dt>Sessions</dt><dd>{s.sessionCount}</dd></div>
						<div><dt>Last class</dt><dd>{fmt(s.lastSessionAt)}</dd></div>
						<div><dt>To do</dt><dd>{s.openAssignments}</dd></div>
					</dl>
					{#if s.status === 'pending'}
						<div class="invite">
							<button type="button" class="link-btn" onclick={() => copy(s.invite_token)}>
								{copied === s.invite_token ? 'Copied' : 'Copy invite link'}
							</button>
							<button type="button" class="link-btn" onclick={() => (emailFor = emailFor === s.id ? '' : s.id)}>
								Email invite
							</button>
						</div>
						{#if emailFor === s.id}
							<form
								method="POST"
								action="?/sendInvite"
								class="inline-form"
								use:enhance={() =>
									async ({ update }) => {
										await update();
										emailFor = '';
									}}
							>
								<input type="hidden" name="id" value={s.id} />
								<label class="sr-only" for="email-{s.id}">Student email</label>
								<input id="email-{s.id}" name="email" type="email" required value={s.invite_email ?? ''} />
								<button class="btn btn--small" type="submit">Send</button>
							</form>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if form && 'sent' in form && form.sent}<p class="muted" role="status">Invite sent.</p>{/if}
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}
	.h1 {
		font-size: 1.75rem;
		font-weight: 700;
	}
	.h2 {
		font-size: 1.2rem;
		font-weight: 700;
	}
	.muted {
		color: var(--text2);
	}
	.small {
		margin-top: 0.75rem;
		font-size: 0.875rem;
	}
	.panel,
	.empty {
		margin-bottom: 1.25rem;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
	}
	.success {
		border-color: var(--brand);
	}
	.empty {
		text-align: center;
		padding-block: 2.5rem;
	}
	.btn {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--text1);
		padding: 0.65rem 1.2rem;
		font-weight: 600;
		color: var(--tile1);
	}
	.btn--small {
		padding: 0.4rem 0.9rem;
		font-size: 0.875rem;
	}
	input,
	select {
		width: 100%;
		min-width: 0;
		border-radius: 0.75rem;
		border: 2px solid var(--tile6);
		background: var(--tile1);
		padding: 0.6rem 0.8rem;
		color: var(--text1);
	}
	.inline-form {
		margin-top: 0.75rem;
		display: flex;
		gap: 0.5rem;
	}
	.add-form {
		margin-top: 1rem;
		display: grid;
		gap: 0.9rem;
		align-items: end;
	}
	@media (min-width: 768px) {
		.add-form {
			grid-template-columns: 1fr 1fr 1.3fr auto;
		}
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	em {
		font-style: normal;
		font-weight: 400;
		color: var(--text2);
	}
	.link-row {
		margin-top: 0.75rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	code {
		overflow-wrap: anywhere;
		border-radius: 0.5rem;
		background: var(--tile3);
		padding: 0.35rem 0.6rem;
		font-size: 0.85rem;
	}
	.error {
		margin-bottom: 1rem;
		color: #c0392b;
	}
	.list {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.row {
		display: grid;
		gap: 0.75rem;
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1rem 1.1rem;
	}
	@media (min-width: 768px) {
		.row {
			grid-template-columns: 1fr auto;
			align-items: center;
		}
		.invite,
		.row .inline-form {
			grid-column: 1 / -1;
		}
	}
	.row-main {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.row-main:hover .name {
		text-decoration: underline;
	}
	.name {
		font-size: 1.1rem;
		font-weight: 700;
	}
	.status {
		border-radius: 999px;
		background: var(--tile3);
		padding: 0.1rem 0.55rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text2);
	}
	.stats {
		display: flex;
		gap: 1.25rem;
	}
	.stats dt {
		font-size: 0.75rem;
		color: var(--text2);
	}
	.stats dd {
		font-weight: 700;
	}
	.invite {
		display: flex;
		gap: 1rem;
	}
	.link-btn {
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: underline;
		color: var(--text1);
	}
</style>
