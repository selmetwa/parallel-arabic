<script lang="ts">
	// A tutor on /tutors and /tutors/<dialect>: enough to choose, with the full profile one click away.
	import { resolve } from '$app/paths';
	import { getDialectInfo } from '$lib/constants/dialects';
	import { formatLessonPrice, type ListedTutor } from '$lib/constants/tutors';
	import TutorAvatar from './TutorAvatar.svelte';
	import TutorContact from './TutorContact.svelte';

	let { tutor, prefill }: { tutor: ListedTutor; prefill: { name: string; email: string } } = $props();
</script>

<article class="card">
	<div class="who">
		<TutorAvatar name={tutor.name} photoUrl={tutor.photoUrl} />
		<div class="min-w-0">
			<h2 class="name"><a href={resolve('/tutors/[slug]', { slug: tutor.slug })}>{tutor.name}</a></h2>
			<p class="headline">{tutor.headline}</p>
			<p class="badges">
				<span class="badge badge--plain">From {tutor.from}</span>
				{#if tutor.price}<span class="badge badge--price">{formatLessonPrice(tutor.price)}</span>{/if}
				{#each tutor.dialects as d (d)}
					{@const info = getDialectInfo(d)}
					<a class="badge" href={resolve('/tutors/[dialect=dialect]', { dialect: d })}>{info?.flag} {info?.name ?? d}</a>
				{/each}
			</p>
		</div>
	</div>

	<p class="about">{tutor.about[0]}</p>
	<a class="more" href={resolve('/tutors/[slug]', { slug: tutor.slug })}>Read {tutor.firstName}'s full profile and qualifications →</a>

	<TutorContact {tutor} {prefill} />
</article>

<style>
	.card {
		padding: 1.5rem;
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
	}
	.who {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.name {
		font-size: 1.2rem;
		font-weight: 700;
		line-height: 1.25;
	}
	.name a:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.headline {
		margin-top: 0.15rem;
		font-size: 0.9rem;
		color: var(--text2);
	}
	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.45rem;
	}
	.badge {
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: var(--tile5);
		font-size: 0.75rem;
		font-weight: 600;
	}
	a.badge:hover {
		background: var(--tile6);
	}
	.badge--price {
		background: rgba(46, 158, 91, 0.15);
		color: #2e9e5b;
	}
	.badge--plain {
		background: transparent;
		border: 1px solid var(--tile5);
	}
	.about {
		margin-top: 1.1rem;
		line-height: 1.6;
	}
	.more {
		display: inline-block;
		margin-top: 0.6rem;
		font-size: 0.9rem;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
