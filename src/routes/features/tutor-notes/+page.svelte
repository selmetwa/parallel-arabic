<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import FeatureGrid from '$lib/components/features/FeatureGrid.svelte';
	import { FEATURE_LINKS } from '$lib/constants/features';
	import { trackEvent } from '$lib/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const feature = $derived(data.feature);
	const others = $derived(FEATURE_LINKS.filter((l) => l.href !== '/features/tutor-notes' && !l.group));

	const STEPS = [
		{
			title: 'Add your notes',
			body: 'Paste them as they are, or upload the .docx, .pdf or a photo of the page. Tables, slashes and half sentences are fine.'
		},
		{
			title: 'Keep what you want',
			body: 'See every word and grammar point that was found, with transliteration and meaning. Untick anything you already know.'
		},
		{
			title: 'Practice it all week',
			body: 'A lesson, your review deck, a quiz, games, a short story and a conversation, all with the words from that class.'
		}
	];

	const ICONS = ['📘', '🧠', '✅', '🎮', '📖', '💬', '🗒️', '📚'];

	onMount(() => trackEvent('tutor_notes_landing_viewed', { signed_in: data.signedIn }));

	const cta = (position: string) => () => trackEvent('tutor_notes_landing_cta', { position, signed_in: data.signedIn });
</script>

{#snippet start(position: string)}
	{#if data.signedIn}
		<a href={resolve('/notes/new')} class="cta" onclick={cta(position)}>
			{feature.app.label} <span aria-hidden="true">→</span>
		</a>
	{:else}
		<a href="{resolve('/signup')}?next={encodeURIComponent('/notes/new')}" class="cta" onclick={cta(position)}>
			{feature.app.label} <span aria-hidden="true">→</span>
		</a>
	{/if}
{/snippet}

<article class="feature mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
	<header class="hero">
		<p class="kicker"><a href={resolve('/features')}>Features</a> · {feature.name}</p>
		<h1 class="hero-title">{feature.heading}</h1>
		<p class="lede">{feature.lede}</p>
		<div class="actions">
			{@render start('hero')}
			<a href="#how" class="btn-quiet">See how it works</a>
		</div>
		<figure class="frame">
			<img
				src={feature.hero.src}
				width={feature.hero.w}
				height={feature.hero.h}
				alt={feature.hero.alt}
				loading="eager"
				fetchpriority="high"
				decoding="async"
			/>
		</figure>
	</header>

	<section id="how" class="how" aria-labelledby="how-title">
		<h2 id="how-title" class="h2">How it works</h2>
		<ol class="steps">
			{#each STEPS as step, i (step.title)}
				<li class="step">
					<span class="step-n" aria-hidden="true">{i + 1}</span>
					<h3 class="h3">{step.title}</h3>
					<p class="body">{step.body}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section class="get" aria-labelledby="get-title">
		<h2 id="get-title" class="h2">What one set of notes becomes</h2>
		<p class="body narrow">
			Most of what a tutor teaches is gone a week later. Instead of a page you never open again, every class turns into
			practice you can do in a few minutes a day.
		</p>
		<div class="cards">
			{#each feature.sections as section, i (section.title)}
				<div class="card">
					<span class="icon" aria-hidden="true">{ICONS[i] ?? '✨'}</span>
					<h3 class="h3">{section.title}</h3>
					<p class="body">{section.body}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="who" aria-labelledby="who-title">
		<h2 id="who-title" class="h2">Made for learners with a tutor</h2>
		<p class="body narrow">
			Whether you take lessons on italki or Preply, have a teacher at home, or go to a class at school, the notes are
			the most personal material you have: the words you actually need, in the dialect you are learning. Tutor Notes
			makes sure they get used.
		</p>
		<ul class="chips" aria-label="Dialects">
			<li>Egyptian</li>
			<li>Levantine</li>
			<li>Moroccan Darija</li>
			<li>Iraqi</li>
			<li>Gulf</li>
			<li>Saudi</li>
			<li>Modern Standard Arabic</li>
		</ul>
		<p class="body narrow">
			Are you a tutor? <a class="inline" href={resolve('/for-tutors')}>Classroom</a> lets you upload the notes for your
			students and assign the practice yourself.
		</p>
	</section>

	<section class="faq">
		<h2 class="h2">Common questions</h2>
		<div class="faq-list">
			{#each feature.faqs as faq (faq.question)}
				<details>
					<summary>{faq.question}</summary>
					<p class="body">{faq.answer}</p>
				</details>
			{/each}
		</div>
	</section>

	<section class="band">
		<h2 class="h2">Bring the notes from your last class</h2>
		<p class="body">It takes about a minute to go from a pasted page to a quiz you can take.</p>
		<div class="actions actions--center">
			{@render start('bottom')}
		</div>
	</section>

	<section class="more">
		<h2 class="h2">Explore more features</h2>
		<FeatureGrid links={others} />
	</section>
</article>

<style>
	.feature {
		padding-block: 3rem 4rem;
	}

	.kicker {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
	}
	.kicker a,
	.inline {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.inline {
		font-weight: 600;
		color: var(--text1);
	}

	.hero-title {
		margin-top: 0.75rem;
		max-width: 22ch;
		font-size: clamp(2rem, 1.4rem + 2.6vw, 3.4rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}

	.lede {
		margin-top: 1.1rem;
		max-width: 42rem;
		font-size: 1.15rem;
		line-height: 1.6;
		color: var(--text2);
		text-wrap: pretty;
	}

	.h2 {
		font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2.1rem);
		font-weight: 600;
		line-height: 1.12;
		letter-spacing: -0.02em;
		color: var(--text1);
		text-wrap: balance;
	}

	.h3 {
		font-size: 1.15rem;
		font-weight: 600;
		color: var(--text1);
	}

	.body {
		margin-top: 0.6rem;
		font-size: 1.0625rem;
		line-height: 1.65;
		color: var(--text2);
		text-wrap: pretty;
	}
	.narrow {
		max-width: 44rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1.75rem;
	}
	.actions--center {
		justify-content: center;
	}

	.cta {
		--lip: color-mix(in srgb, var(--text1) 70%, #000);
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding: 0.9rem 1.6rem;
		font-weight: 600;
		background: var(--text1);
		color: var(--tile1);
		box-shadow: 0 4px 0 var(--lip);
		transition: transform 0.18s ease;
	}
	.cta:hover {
		transform: translateY(-2px);
	}
	.cta:active {
		transform: translateY(3px);
		box-shadow: 0 1px 0 var(--lip);
	}

	.btn-quiet {
		border-radius: 999px;
		border: 2px solid var(--tile6);
		padding: 0.8rem 1.4rem;
		font-weight: 600;
		color: var(--text1);
		transition: border-color 0.2s ease;
	}
	.btn-quiet:hover {
		border-color: var(--text1);
	}

	a:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}

	.frame {
		margin-top: 2.5rem;
		overflow: hidden;
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		box-shadow: 0 24px 48px -24px color-mix(in srgb, var(--text1) 45%, transparent);
	}
	.frame img {
		display: block;
		width: 100%;
		height: auto;
	}

	.how,
	.get,
	.who {
		margin-top: 5rem;
		scroll-margin-top: 5rem;
	}

	.steps {
		display: grid;
		gap: 1.5rem;
		margin-top: 1.5rem;
	}
	@media (min-width: 760px) {
		.steps {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.step {
		border-top: 2px solid var(--tile6);
		padding-top: 1rem;
	}
	.step-n {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.2rem;
		height: 2.2rem;
		margin-bottom: 0.6rem;
		border-radius: 50%;
		background: var(--text1);
		color: var(--tile1);
		font-weight: 700;
	}

	.cards {
		display: grid;
		gap: 1rem;
		margin-top: 1.75rem;
	}
	@media (min-width: 640px) {
		.cards {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1000px) {
		.cards {
			grid-template-columns: repeat(4, 1fr);
		}
	}
	.card {
		border-radius: 1.25rem;
		border: 2px solid var(--tile5);
		border-bottom-width: 4px;
		background: var(--tile3);
		padding: 1.2rem 1.25rem;
	}
	.card .body {
		font-size: 0.975rem;
	}
	.icon {
		display: block;
		margin-bottom: 0.5rem;
		font-size: 1.6rem;
		line-height: 1;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1.25rem;
	}
	.chips li {
		border-radius: 999px;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		padding: 0.35rem 0.85rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text1);
	}

	.faq {
		margin-top: 5rem;
		max-width: 48rem;
	}
	.faq-list {
		display: grid;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}
	details {
		border-radius: 1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 1rem 1.2rem;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
		color: var(--text1);
	}

	.band {
		margin-top: 5rem;
		border-radius: 1.5rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 3rem 1.5rem;
		text-align: center;
	}
	.band .body {
		margin-inline: auto;
		max-width: 34rem;
	}

	.more {
		margin-top: 5rem;
	}
	.more .h2 {
		margin-bottom: 1.5rem;
	}
</style>
