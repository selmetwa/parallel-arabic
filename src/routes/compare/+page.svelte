<script lang="ts">
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import { COMPARED_APPS, COMPARE_UPDATED, OURS } from '$lib/constants/compare';

	let { data } = $props();

	const limits = [
		'There’s no Android app in the store yet. On Android you use the website, which you can add to your home screen.',
		'It needs an internet connection.',
		'The tutor checks whether you were understood. It doesn’t grade how native you sound.',
		'Our Moroccan course is shorter than the others, and voice-led lessons are only in Egyptian and Levantine so far.'
	];
</script>

{#snippet start(where: string)}
	<a
		class="cta"
		href={data.session ? resolve('/lessons') : resolve('/signup')}
		onclick={() => trackEvent('compare_cta_clicked', { where, signed_in: !!data.session })}
	>
		{data.session ? 'Go to your course' : 'Pick your dialect'}
	</a>
{/snippet}

<div class="page">
	<header class="wrap hero">
		<h1 class="hero-title">Parallel Arabic and the other ways to learn Arabic</h1>
		<p class="lede">
			Most apps teach Modern Standard Arabic, the Arabic of books and news. We start with the dialect
			you want to speak. Here’s how that compares with eight popular choices, including when you’d be
			better off with one of them.
		</p>
		{@render start('hero')}
		<p class="fine">Updated {COMPARE_UPDATED}</p>
	</header>

	<section class="section band">
		<div class="wrap">
			<h2 class="title">Which Arabic does each one teach?</h2>
			<p class="body">
				This is the question to ask first. Someone from Cairo and someone from Beirut use different words
				for “how are you?”, “now” and “I want”.
			</p>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label="Comparison table" tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">App</th>
							<th scope="col">Arabic it teaches</th>
							<th scope="col">How you learn</th>
							<th scope="col">Best for</th>
						</tr>
					</thead>
					<tbody>
						<tr class="ours">
							<th scope="row">Parallel Arabic</th>
							<td>{OURS.arabic}</td>
							<td>{OURS.method}</td>
							<td>{OURS.bestFor}</td>
						</tr>
						{#each COMPARED_APPS as app (app.id)}
							<tr>
								<th scope="row"><a class="link" href="#{app.id}">{app.name}</a></th>
								<td>{app.arabic}</td>
								<td>{app.method}</td>
								<td>{app.bestFor}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>

	<section class="section">
		<div class="wrap">
			<h2 class="title">One at a time</h2>
			{#each COMPARED_APPS as app (app.id)}
				<article id={app.id} class="versus">
					<div>
						<h3>Parallel Arabic vs {app.name}</h3>
						<p class="body">{app.summary}</p>
					</div>
					<div class="picks">
						<div>
							<h4>Pick {app.name} if</h4>
							<p>{app.pickThem}</p>
						</div>
						<div>
							<h4>Pick Parallel Arabic if</h4>
							<p>{app.pickUs}</p>
						</div>
					</div>
				</article>
			{/each}
			<p class="fine">
				What we say about each app comes from its own website, checked in {COMPARE_UPDATED}:
				{#each COMPARED_APPS as app, i (app.id)}
					<a class="link" href={app.source} target="_blank" rel="noopener nofollow">{app.name}</a>{i <
					COMPARED_APPS.length - 1
						? ', '
						: '. '}
				{/each}
				Apps change, so check theirs before you pay for anything.
			</p>
		</div>
	</section>

	<section class="section band">
		<div class="wrap two">
			<div>
				<h2 class="title">Where we fall short</h2>
				<ul class="limits">
					{#each limits as l (l)}<li>{l}</li>{/each}
				</ul>
			</div>
			<div>
				<h2 class="title">See for yourself</h2>
				<p class="body">
					<a class="link" href={resolve('/speak-arabic-with-ai')}>Play a voice-led lesson</a> in Egyptian
					or Levantine, <a class="link" href={resolve('/arabic-dialects')}>compare the dialects</a> side
					by side, or look up a phrase in the
					<a class="link" href={resolve('/how-to-say')}>phrasebook</a>. You don’t need an account for any
					of them.
				</p>
			</div>
		</div>
	</section>

	<section class="section">
		<div class="narrow">
			<h2 class="title">Common questions</h2>
			<div class="faqs">
				{#each data.faqs as f (f.question)}
					<details>
						<summary>{f.question}</summary>
						<p>{f.answer}</p>
					</details>
				{/each}
			</div>
		</div>
	</section>

	<section class="section band end">
		<h2 class="title">Learn the Arabic you’ll use.</h2>
		{@render start('end')}
	</section>
</div>

<style>
	.wrap,
	.narrow {
		margin-inline: auto;
		max-width: 72rem;
		padding-inline: clamp(1rem, 4vw, 2rem);
	}
	.narrow {
		max-width: 48rem;
	}
	.hero {
		padding-block: clamp(2.5rem, 1.5rem + 4vw, 5rem);
	}
	.hero-title {
		max-width: 20ch;
		font-size: clamp(2.2rem, 1.5rem + 3vw, 3.75rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}
	.lede {
		margin-block: 1.5rem 2rem;
		max-width: 40rem;
		font-size: clamp(1.0625rem, 1rem + 0.35vw, 1.25rem);
		line-height: 1.6;
		color: var(--text2);
	}
	.fine {
		margin-top: 1.25rem;
		font-size: 0.875rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.cta {
		display: inline-block;
		border-radius: 999px;
		padding: 0.95rem 1.6rem;
		font-weight: 600;
		background: var(--text1);
		color: var(--tile1);
	}
	.cta:hover {
		opacity: 0.88;
	}
	.section {
		padding-block: clamp(3.5rem, 2.5rem + 4vw, 6rem);
	}
	.band {
		border-block: 1px solid var(--tile4);
		background: var(--tile3);
	}
	.title {
		font-size: clamp(1.75rem, 1.3rem + 1.9vw, 2.6rem);
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}
	.body {
		margin-top: 0.75rem;
		max-width: 42rem;
		line-height: 1.65;
		color: var(--text2);
		text-wrap: pretty;
	}
	.link {
		font-weight: 600;
		color: var(--text1);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.scroll {
		margin-top: 2rem;
		overflow-x: auto;
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
	}
	table {
		width: 100%;
		min-width: 46rem;
		border-collapse: collapse;
		text-align: left;
		line-height: 1.5;
		color: var(--text2);
	}
	th,
	td {
		padding: 1rem 1.25rem;
		vertical-align: top;
		border-bottom: 1px solid var(--tile4);
	}
	tbody tr:last-child > * {
		border-bottom: 0;
	}
	th {
		font-weight: 600;
		color: var(--text1);
	}
	tbody th {
		white-space: nowrap;
	}
	.ours {
		background: var(--tile4);
		color: var(--text1);
	}
	.versus {
		display: grid;
		gap: 1.5rem;
		padding-block: 2.25rem;
		border-bottom: 1px solid var(--tile4);
		scroll-margin-top: 5rem;
	}
	.versus h3 {
		font-size: 1.35rem;
		font-weight: 600;
		letter-spacing: -0.02em;
		color: var(--text1);
	}
	.picks {
		display: grid;
		gap: 1.5rem;
		line-height: 1.65;
		color: var(--text2);
	}
	.picks h4 {
		margin-bottom: 0.3rem;
		font-weight: 600;
		color: var(--text1);
	}
	@media (min-width: 700px) {
		.picks {
			grid-template-columns: 1fr 1fr;
			gap: 2.5rem;
		}
	}
	@media (min-width: 1024px) {
		.versus {
			grid-template-columns: 1fr 2fr;
			gap: 3rem;
		}
	}
	.two {
		display: grid;
		gap: 2.5rem;
	}
	@media (min-width: 900px) {
		.two {
			grid-template-columns: 1fr 1fr;
			gap: 4rem;
		}
	}
	.limits {
		margin-top: 1rem;
		padding-left: 1.2rem;
		list-style: disc;
		line-height: 1.65;
		color: var(--text2);
	}
	.limits li + li {
		margin-top: 0.6rem;
	}
	.faqs {
		display: grid;
		gap: 0.6rem;
		margin-top: 2rem;
	}
	details {
		border-radius: 1rem;
		border: 1px solid var(--tile4);
		padding: 1rem 1.25rem;
	}
	summary {
		cursor: pointer;
		font-weight: 600;
		color: var(--text1);
	}
	details p {
		margin-top: 0.6rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.end {
		padding-inline: 1rem;
		text-align: center;
	}
	.end .cta {
		margin-top: 2rem;
	}
	a:focus-visible,
	summary:focus-visible,
	.scroll:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
