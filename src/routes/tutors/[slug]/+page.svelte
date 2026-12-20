<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { formatLessonPrice } from '$lib/constants/tutors';
	import TutorAvatar from '$lib/components/tutors/TutorAvatar.svelte';
	import TutorContact from '$lib/components/tutors/TutorContact.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const tutor = $derived(data.tutor);
</script>

<div class="tutors-page">
	<p class="eyebrow"><a href={resolve('/tutors')}>← All tutors</a></p>

	<div class="profile">
		<article class="main">
			<header class="who">
				<TutorAvatar name={tutor.name} photoUrl={tutor.photoUrl} size="lg" />
				<div class="min-w-0">
					<h1>{tutor.name}</h1>
					<p class="headline">{tutor.headline}</p>
					<p class="badges">
						<span class="badge badge--plain">From {tutor.from}</span>
						{#each tutor.dialects as d (d)}
							{@const info = getDialectInfo(d)}
							<a class="badge" href={resolve('/tutors/[dialect=dialect]', { dialect: d })}>{info?.flag} {info?.name ?? d}</a>
						{/each}
					</p>
				</div>
			</header>

			<section>
				<h2>How I teach</h2>
				{#each tutor.about as para, i (i)}
					<p class="about">{para}</p>
				{/each}
			</section>

			<section>
				<h2>Qualifications and experience</h2>
				{#if tutor.credentials.length}
					<ul class="creds">
						{#each tutor.credentials as c (c)}
							<li>{c}</li>
						{/each}
					</ul>
					<p class="note">Qualifications are provided by the tutor.</p>
				{:else}
					<p class="note">{tutor.firstName} hasn't listed qualifications yet.</p>
				{/if}
			</section>

			<section>
				<h2>Lessons</h2>
				<ul class="creds">
					<li>
						Teaches {tutor.dialects.map((d) => getDialectInfo(d)?.name ?? d).join(' and ')}.
					</li>
					{#if tutor.price}
						<li>Price: {formatLessonPrice(tutor.price)}. Times, length and the final price are agreed with {tutor.firstName} directly.</li>
					{:else}
						<li>Times, lesson length and price are agreed with {tutor.firstName} directly.</li>
					{/if}
				</ul>
			</section>
		</article>

		<aside class="side">
			{#if tutor.canMessage || tutor.hasWhatsapp}
				<div class="contact-card">
					<h2>Book lessons with {tutor.firstName}</h2>
					<p class="side-note">Send a message with your level and goals. {tutor.firstName} replies to you directly.</p>
					<TutorContact {tutor} prefill={data.prefill} alwaysOpen />
				</div>
			{/if}
			<p class="side-links">
				Practise between lessons:
				{#each tutor.dialects as d, i (d)}
					{#if i > 0}·{/if}
					<a href={resolve(`/${d}` as Pathname)}>{getDialectInfo(d)?.shortName ?? d} lessons</a>
				{/each}
				· <a href={resolve('/tutor')}>conversation tutor</a>
			</p>
		</aside>
	</div>
</div>

<style>
	.eyebrow {
		margin-bottom: 1.25rem;
	}
	.profile {
		display: grid;
		gap: 2rem;
		align-items: start;
	}
	@media (min-width: 64rem) {
		.profile {
			grid-template-columns: minmax(0, 1fr) 24rem;
		}
		.side {
			position: sticky;
			top: 1.5rem;
		}
	}
	.main {
		max-width: 46rem;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}
	h1 {
		margin-top: 0;
	}
	.headline {
		margin-top: 0.25rem;
		color: var(--text2);
	}
	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.6rem;
	}
	.badge {
		padding: 0.15rem 0.6rem;
		border-radius: 999px;
		background: var(--tile5);
		font-size: 0.8rem;
		font-weight: 600;
	}
	a.badge:hover {
		background: var(--tile6);
	}
	.badge--plain {
		background: transparent;
		border: 1px solid var(--tile5);
	}
	section {
		margin-top: 2rem;
	}
	section h2,
	.contact-card h2 {
		margin-bottom: 0.6rem;
		font-size: 1.15rem;
		font-weight: 700;
	}
	.about {
		line-height: 1.65;
	}
	.about + .about {
		margin-top: 0.75rem;
	}
	.note {
		margin-top: 0.5rem;
		font-size: 0.85rem;
		color: var(--text2);
	}
	.creds {
		padding-left: 1.1rem;
		list-style: disc;
		line-height: 1.6;
	}
	.creds li + li {
		margin-top: 0.3rem;
	}
	.contact-card {
		padding: 1.5rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
	}
	.side-note {
		color: var(--text2);
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.side-links {
		margin-top: 1rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.side-links a {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
