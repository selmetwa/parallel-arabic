<script lang="ts">
	import { resolve } from '$app/paths';
	import { trackEvent } from '$lib/analytics';
	import GuidedDemo from '$lib/components/GuidedDemo.svelte';
	import { GUIDED_DEMOS } from '$lib/guided/demos';
	import { saveVarietyHint } from '$lib/helpers/variety-hint';

	let { data } = $props();

	const steps = [
		{
			title: 'The tutor explains',
			body: 'In English, out loud: what the phrase means, when people say it, and how to make any sound English doesn’t have.'
		},
		{
			title: 'You hear it, then say it',
			body: 'A separate Arabic voice says the phrase in the dialect. A short sound tells you it’s your turn.'
		},
		{
			title: 'It checks what it heard',
			body: 'If it understood you, the lesson moves on. If not, you hear the phrase again, slowly or word by word, and have another go.'
		},
		{
			title: 'You use it in a scene',
			body: 'Every lesson ends in a short role-play, like answering the door to a neighbor or arguing over a taxi fare.'
		}
	];

	const levels = [
		{ level: 'A1', body: 'Greet a neighbor, count, talk about your family, order lunch, find someone at the airport.' },
		{ level: 'A2', body: 'Describe your day, explain what hurts, bargain in a shop, get through a simple job interview.' },
		{ level: 'B1', body: 'React to a friend’s news, talk about your dreams, check into a hotel, get a repair sorted out.' },
		{ level: 'B2', body: 'Tell a proper story, question a guide at an ancient site, present to your team, pitch a business idea.' }
	];

	const limits = [
		'It checks whether you were understood. It doesn’t grade how native you sound.',
		'It sometimes mishears, most often on very short words. Say “skip” and carry on.',
		'It won’t replace talking to people. It gets you ready to.'
	];

	function start(dialect: (typeof GUIDED_DEMOS)[number]['dialect']) {
		if (!data.session) saveVarietyHint(dialect, '');
		trackEvent('speak_with_ai_cta_clicked', { dialect, signed_in: !!data.session });
	}
</script>

{#snippet starts()}
	<div class="starts">
		{#each GUIDED_DEMOS as d (d.dialect)}
			<a
				class="cta"
				href={data.session
					? `${resolve('/lessons/structured/[dialect]', { dialect: d.dialect })}?track=speaking`
					: resolve('/signup')}
				onclick={() => start(d.dialect)}>Start {d.label}</a
			>
		{/each}
	</div>
{/snippet}

<div class="page">
	<header class="hero mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<div>
			<h1 class="hero-title">Speak Arabic with AI, and let the tutor lead.</h1>
			<p class="lede">
				A voice walks you through each lesson in plain English. It teaches you a phrase, waits while
				you say it, and tells you if it understood. Tap once to start, then put your phone down.
			</p>
			{@render starts()}
			<p class="fine">New subscribers start with a free trial.</p>
		</div>
		<GuidedDemo source="speak-with-ai" />
	</header>

	<section class="section band">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<h2 class="title">How a voice-led lesson works</h2>
			<ol class="grid4">
				{#each steps as s, i (s.title)}
					<li class="tile">
						<p class="n">Step {i + 1}</p>
						<h3>{s.title}</h3>
						<p>{s.body}</p>
					</li>
				{/each}
			</ol>
			<p class="body">
				You can say “repeat”, “slower” or “skip” whenever you need to. There are buttons too, for when
				you’d rather not talk to it.
			</p>
		</div>
	</section>

	<section class="section">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<h2 class="title">Hear the dialects apart</h2>
			<p class="body">
				The same first lesson, in two dialects and in Fusha, the formal Arabic they share. Even “how are
				you?” is a different word in Cairo and in Beirut, so each has its own lessons, voice and
				explanations.
			</p>
			<div class="scripts">
				{#each GUIDED_DEMOS as d (d.dialect)}
					<section class="tile" aria-label="{d.label} demo transcript">
						<h3>{d.label} demo, word for word</h3>
						<dl>
							{#each d.lines as l (l.clip)}
								<div>
									<dt>{l.text}</dt>
									{#each l.phrases as p (p.clip)}
										<dd>
											<span class="ar" lang="ar" dir="rtl">{p.arabic}</span>
											<span><strong>{p.transliteration}</strong> {p.english}</span>
										</dd>
									{/each}
									{#if l.then === 'turn'}<dd class="turn">Your turn</dd>{/if}
								</div>
							{/each}
						</dl>
					</section>
				{/each}
			</div>
		</div>
	</section>

	<section class="section band">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<h2 class="title">What you’ll be able to say</h2>
			<p class="body">79 voice-led lessons in Egyptian Arabic and 79 in Levantine, from A1 to B2.</p>
			<ul class="grid4">
				{#each levels as l (l.level)}
					<li class="tile">
						<h3>{l.level}</h3>
						<p>{l.body}</p>
					</li>
				{/each}
			</ul>
		</div>
	</section>

	<section class="section">
		<div class="two mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<div>
				<h2 class="title">What it can’t do</h2>
				<ul class="limits">
					{#each limits as l (l)}<li>{l}</li>{/each}
				</ul>
			</div>
			<div>
				<h2 class="title">Ready for open conversation?</h2>
				<p class="body">
					When you want to choose the topic and answer in your own words, talk to the
					<a class="link" href={resolve('/tutor')}>AI Arabic Tutor</a>. For single sentences with a
					score, try <a class="link" href={resolve('/speak')}>speaking practice</a>. And if you’re
					curious how this works underneath, read
					<a class="link" href={resolve('/blog/learning-arabic-with-ai')}>learning Arabic with AI</a>.
				</p>
			</div>
		</div>
	</section>

	<section class="section band">
		<div class="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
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

	<section class="section end px-4">
		<h2 class="title">Say your first sentence today.</h2>
		{@render starts()}
	</section>
</div>

<style>
	.page {
		overflow-x: clip;
	}
	.hero {
		display: grid;
		align-items: center;
		gap: 2.5rem;
		padding-block: 2.5rem 4rem;
	}
	@media (min-width: 1024px) {
		.hero {
			grid-template-columns: 1.1fr 1fr;
			gap: 4rem;
			padding-block: 4.5rem 5.5rem;
		}
	}
	.hero-title {
		font-size: clamp(2.3rem, 1.5rem + 3.4vw, 4rem);
		font-weight: 600;
		line-height: 1.04;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}
	.lede {
		margin-top: 1.5rem;
		max-width: 36rem;
		font-size: clamp(1.0625rem, 1rem + 0.35vw, 1.25rem);
		line-height: 1.6;
		color: var(--text2);
	}
	.fine {
		margin-top: 1rem;
		font-size: 0.875rem;
		color: var(--text2);
	}
	.starts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 2rem;
	}
	.cta {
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
		margin-top: 1rem;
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
	.grid4 {
		display: grid;
		gap: 1rem;
		margin-block: 2rem;
	}
	@media (min-width: 640px) {
		.grid4 {
			grid-template-columns: 1fr 1fr;
		}
	}
	@media (min-width: 1024px) {
		.grid4 {
			grid-template-columns: repeat(4, 1fr);
		}
	}
	.tile {
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.tile h3 {
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--text1);
	}
	.tile h3 + p {
		margin-top: 0.4rem;
	}
	.n {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.scripts,
	.two {
		display: grid;
		gap: 1.5rem;
	}
	.scripts {
		margin-top: 2rem;
	}
	@media (min-width: 900px) {
		.scripts,
		.two {
			grid-template-columns: 1fr 1fr;
			align-items: start;
		}
		.two {
			gap: 4rem;
		}
	}
	dl > div {
		padding-block: 0.8rem;
		border-bottom: 1px solid var(--tile4);
	}
	dl > div:last-child {
		border-bottom: 0;
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.8rem;
		margin-top: 0.3rem;
	}
	dd .ar {
		font-size: 1.35rem;
		color: var(--text1);
	}
	dd strong {
		color: var(--text1);
	}
	.turn {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text1);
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
		background: var(--tile1);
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
		text-align: center;
	}
	.end .starts {
		justify-content: center;
	}
	a:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
