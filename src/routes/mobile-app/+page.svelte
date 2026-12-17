<script lang="ts">
	import { resolve } from '$app/paths';
	import AppStoreBadge from '$lib/components/AppStoreBadge.svelte';
	import { TESTIMONIALS, EGYPTIAN_TESTIMONIAL } from '$lib/constants/testimonials';

	let { data } = $props();

	// Captured from the app at 1080×1920 (Dec 2026), saved at half size. Middle one sits in front.
	const phones = [
		{
			src: '/screenshots/mobile/lesson.png',
			w: 540,
			h: 960,
			alt: 'A lesson teaching the words for father, mother, brother and sister, with audio'
		},
		{
			src: '/screenshots/mobile/story.png',
			w: 540,
			h: 960,
			alt: 'A graded story with the English and transliteration over each Arabic word'
		},
		{
			src: '/screenshots/mobile/tutor.png',
			w: 540,
			h: 960,
			alt: 'Ordering at a café with the AI Tutor, with a suggested reply to try'
		}
	];

	const perks = [
		{
			icon: '🔔',
			title: 'Reminders that keep your streak',
			body: 'A nudge when reviews are due or your streak is about to break, and nothing more.'
		},
		{
			icon: '🔄',
			title: 'Syncs with the web',
			body: 'One account. Start a story on your laptop and finish it on the train.'
		},
		{
			icon: '🎤',
			title: 'Built for speaking',
			body: 'Talk to the AI Tutor and practice pronunciation with your phone’s microphone.'
		},
		{
			icon: '🌍',
			title: 'Every dialect inside',
			body: 'Egyptian, Levantine, Moroccan, Iraqi, Gulf, Saudi and Fusha, same as the web.'
		}
	];

	type Platform = 'android' | 'desktop' | 'other';
	const platforms: { id: Platform; label: string; icon: string; steps: string[] }[] = [
		{
			id: 'android',
			label: 'Android',
			icon: '🤖',
			steps: [
				'Open parallel-arabic.com in Chrome.',
				'Tap the menu (⋮) in the top right.',
				'Tap “Install app” or “Add to Home screen”.',
				'Confirm, and the app appears on your home screen.'
			]
		},
		{
			id: 'desktop',
			label: 'Desktop',
			icon: '💻',
			steps: [
				'Open parallel-arabic.com in Chrome or Edge.',
				'Click the install icon at the right of the address bar.',
				'Or open the menu (⋮) and choose “Install Parallel Arabic”.',
				'It opens in its own window, separate from your browser.'
			]
		},
		{
			id: 'other',
			label: 'Other browsers',
			icon: '🌐',
			steps: [
				'Firefox on Android: menu → “Install” or “Add to Home screen”.',
				'Samsung Internet: menu → “Add page to” → “Home screen”.',
				'Anywhere else: look for “Install” or “Add to Home screen” in the menu.'
			]
		}
	];
	let platform = $state<Platform>('android');
	const current = $derived(platforms.find((p) => p.id === platform) ?? platforms[0]);

	// ── What makes it different ──
	const reasons = [
		{
			title: 'The dialects people actually speak',
			body: 'Most apps teach only Modern Standard Arabic, the Arabic of the news. Here you learn Egyptian, Levantine, Moroccan, Iraqi, Gulf or Saudi Arabic, with Fusha one tap away.'
		},
		{
			title: 'Reading that grows with you',
			body: 'Graded stories put the English and transliteration under every Arabic word. Turn them off one at a time as your reading gets stronger.'
		},
		{
			title: 'Real conversations, not just drills',
			body: 'The AI Tutor role-plays everyday situations in your dialect, teaches the key words first, and corrects you as you go.'
		},
		{
			title: 'Built around your words',
			body: 'Every word you save from a story or lesson comes back in games and spaced-repetition review until it sticks.'
		}
	];

	// ── Core features ──
	const features: { title: string; body: string; href: `/features/${string}` }[] = [
		{
			title: 'Structured lessons from A1 to C2',
			body: 'A learning path for each dialect, with new words, audio, quizzes and grammar notes.',
			href: '/features/arabic-course'
		},
		{
			title: 'Graded stories',
			body: 'Short stories at your level, read aloud at the speed you choose.',
			href: '/features/arabic-reading-practice'
		},
		{
			title: 'Tap any word',
			body: 'See what it means in that sentence, its root, and how the other dialects say it.',
			href: '/features/tap-to-translate'
		},
		{
			title: 'AI Tutor conversations',
			body: 'Order coffee, catch a taxi or meet someone new, out loud or by typing.',
			href: '/features/arabic-conversation-practice'
		},
		{
			title: 'Pronunciation feedback',
			body: 'Say a sentence into your phone and see how close you were.',
			href: '/features/arabic-pronunciation-practice'
		},
		{
			title: 'Spaced-repetition review',
			body: 'Saved words return right before you’d forget them.',
			href: '/features/arabic-spaced-repetition'
		}
	];

	// ── How it works ──
	const howSteps = [
		{
			title: 'Download and pick a dialect',
			body: 'Tell us which Arabic you want to speak and roughly how much you know. It takes a minute.'
		},
		{
			title: 'Start your first lesson or story',
			body: 'Complete beginners can start with the alphabet; everyone else goes straight into lessons and stories at their level.'
		},
		{
			title: 'Practice a few minutes a day',
			body: 'Set a daily goal, keep your streak, and talk to the AI Tutor once the words start to stick.'
		}
	];

	// ── In action (captured Dec 2026, saved at half size) ──
	const screens = [
		{
			src: '/screenshots/mobile/path.png',
			title: 'A path for every dialect',
			body: 'Lessons from your first greeting onwards.',
			alt: 'The Egyptian Arabic learning path, starting with Greetings and Introductions'
		},
		{
			src: '/screenshots/mobile/definition.png',
			title: 'Every word explained',
			body: 'Meaning, root and how it’s used in this sentence.',
			alt: 'The definition of سنة, year, with its root and how it is used in the story'
		},
		{
			src: '/screenshots/mobile/tutor-words.png',
			title: 'Key words before you talk',
			body: 'Hear each word, then say it yourself.',
			alt: 'The AI Tutor teaching the word عايز, I want, before a café conversation'
		},
		{
			src: '/screenshots/mobile/quiz.png',
			title: 'Quick checks',
			body: 'Short quizzes so new words stick.',
			alt: 'A lesson quiz asking which word means father'
		}
	];

	// ── Reviews, found by their bold line ──
	const pool = [EGYPTIAN_TESTIMONIAL, ...TESTIMONIALS];
	const reviews = [
		'better than Kalam by a long shot',
		'best app I have found',
		'outgrowing Duolingo'
	]
		.map((line) => pool.find((q) => q.some((seg) => seg.b && seg.t.includes(line))))
		.filter((q) => q !== undefined);

	// ── Dialects ──
	const dialectLinks = [
		{
			href: '/egyptian-arabic',
			flag: '🇪🇬',
			name: 'Egyptian Arabic',
			note: 'The most widely understood'
		},
		{
			href: '/levantine',
			flag: '🇱🇧',
			name: 'Levantine Arabic',
			note: 'Syria, Lebanon, Jordan, Palestine'
		},
		{ href: '/darija', flag: '🇲🇦', name: 'Moroccan Darija', note: 'Morocco' },
		{ href: '/iraqi', flag: '🇮🇶', name: 'Iraqi Arabic', note: 'Baghdadi Arabic' },
		{
			href: '/khaleeji',
			flag: '🇦🇪',
			name: 'Gulf Arabic',
			note: 'UAE, Kuwait, Qatar, Bahrain, Oman'
		},
		{ href: '/saudi', flag: '🇸🇦', name: 'Saudi Arabic', note: 'Hijazi: Jeddah, Mecca, Medina' },
		{
			href: '/fusha',
			flag: '📖',
			name: 'Modern Standard Arabic',
			note: 'News, books and formal speech'
		},
		{
			href: '/arabic-dialects',
			flag: '🗺️',
			name: 'Compare every dialect',
			note: 'Which one should you learn?'
		}
	] as const;
</script>

<div class="page">
	<!-- ── Hero ──────────────────────────────────────────────────────────── -->
	<header class="hero mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<div class="hero-copy">
			<p class="kicker">Arabic learning app for iPhone and iPad</p>
			<h1 class="hero-title">Learn Arabic as it’s <span class="ink">really spoken.</span></h1>
			<p class="lede">
				Egyptian, Levantine, Moroccan, Iraqi, Gulf or Saudi Arabic, with Fusha alongside. Lessons,
				stories and the AI Tutor in five spare minutes a day.
			</p>
			<div class="mt-8 flex flex-wrap items-center gap-4">
				<AppStoreBadge
					campaign="mobile-app-hero"
					className="rounded-2xl !bg-[var(--text1)] px-6 py-3 !text-[var(--tile1)] hover:-translate-y-0.5 hover:opacity-90"
				/>
				<a href="#android" class="link">On Android or desktop?</a>
			</div>
			<!-- From the App Store listing (itunes.apple.com/lookup, US): 5.0 from 6 ratings, Dec 2026. -->
			<p class="rating">
				<span class="stars" aria-hidden="true">★★★★★</span>
				<span><strong>5.0</strong> on the App Store</span>
			</p>
			<p class="assure">Free to download · Your progress syncs with the web</p>
		</div>

		<div class="phones" aria-label="Screens from the app" role="group">
			{#each phones as p, i (p.src)}
				<figure class="phone phone--{i}">
					<img
						src={p.src}
						width={p.w}
						height={p.h}
						alt={p.alt}
						loading={i === 1 ? 'eager' : 'lazy'}
						decoding="async"
					/>
				</figure>
			{/each}
		</div>
	</header>

	<!-- ── What you get ──────────────────────────────────────────────────── -->
	<section class="band">
		<ul class="perks mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			{#each perks as perk (perk.title)}
				<li class="perk">
					<span class="perk-icon" aria-hidden="true">{perk.icon}</span>
					<h2 class="perk-title">{perk.title}</h2>
					<p class="perk-body">{perk.body}</p>
				</li>
			{/each}
		</ul>
	</section>

	<!-- ── What makes it different ───────────────────────────────────────── -->
	<section class="section mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<p class="kicker">What makes it different</p>
		<h2 class="title max-w-3xl">An Arabic app that teaches the Arabic you’ll actually hear.</h2>
		<ol class="reasons">
			{#each reasons as r, i (r.title)}
				<li class="reason">
					<span class="reason-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
					<h3>{r.title}</h3>
					<p>{r.body}</p>
				</li>
			{/each}
		</ol>
	</section>

	<!-- ── Core features ─────────────────────────────────────────────────── -->
	<section class="section mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<div class="features">
			<div>
				<p class="kicker">Features</p>
				<h2 class="title">Everything you need to understand and speak Arabic.</h2>
				<ul class="feature-list">
					{#each features as f (f.href)}
						<li>
							<h3>
								<a href={resolve(f.href)}>{f.title} <span aria-hidden="true">→</span></a>
							</h3>
							<p>{f.body}</p>
						</li>
					{/each}
				</ul>
			</div>
			<figure class="phone phone--solo">
				<img
					src="/screenshots/mobile/story.png"
					width="540"
					height="960"
					alt="A graded story with the English and transliteration over each Arabic word"
					loading="lazy"
					decoding="async"
				/>
			</figure>
		</div>
	</section>

	<!-- ── How it works ──────────────────────────────────────────────────── -->
	<section class="band band--section">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<p class="kicker">How it works</p>
			<h2 class="title">Three steps to your first Arabic conversation.</h2>
			<ol class="how">
				{#each howSteps as step, i (step.title)}
					<li class="how-step">
						<span class="step-num step-num--lg" aria-hidden="true">{i + 1}</span>
						<h3>{step.title}</h3>
						<p>{step.body}</p>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- ── In action ─────────────────────────────────────────────────────── -->
	<section class="section mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<p class="kicker">Inside the app</p>
		<h2 class="title">See it in action.</h2>
		<ul class="screens">
			{#each screens as sc (sc.src)}
				<li>
					<figure class="phone phone--grid">
						<img
							src={sc.src}
							width="540"
							height="960"
							alt={sc.alt}
							loading="lazy"
							decoding="async"
						/>
					</figure>
					<h3 class="screen-title">{sc.title}</h3>
					<p class="screen-body">{sc.body}</p>
				</li>
			{/each}
		</ul>
	</section>

	<!-- ── Reviews ───────────────────────────────────────────────────────── -->
	<section class="section mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<div class="reviews-head">
			<div>
				<p class="kicker">From learners</p>
				<h2 class="title">Learners love it.</h2>
			</div>
			<p class="rating rating--lg">
				<span class="stars" aria-hidden="true">★★★★★</span>
				<span><strong>5.0</strong> on the App Store</span>
			</p>
		</div>
		<ul class="reviews">
			{#each reviews as q, i (i)}
				<li class="review">
					<blockquote>
						{#each q as seg, k (k)}{#if seg.b}<strong>{seg.t}</strong>{:else}{seg.t}{/if}{/each}
					</blockquote>
				</li>
			{/each}
		</ul>
		<a href={resolve('/testimonials')} class="link mt-6 inline-block">Read more from learners →</a>
	</section>

	<!-- ── Android and desktop ───────────────────────────────────────────── -->
	<section id="android" class="section mx-auto max-w-3xl px-4 sm:px-6">
		<p class="kicker">Android and desktop</p>
		<h2 class="title">Install the web app in a few taps.</h2>
		<p class="body">
			There’s no Android app yet. The web app installs to your home screen or dock with its own icon
			and a full-screen window, and works just like the app.
		</p>

		<div class="install">
			<div class="tabs" role="group" aria-label="Your device">
				{#each platforms as p (p.id)}
					<button
						type="button"
						class="tab"
						aria-pressed={platform === p.id}
						onclick={() => (platform = p.id)}
					>
						<span aria-hidden="true">{p.icon}</span>
						{p.label}
					</button>
				{/each}
			</div>
			<ol class="steps">
				{#each current.steps as step, i (step)}
					<li class="step">
						<span class="step-num" aria-hidden="true">{i + 1}</span>
						<span>{step}</span>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- ── FAQ ───────────────────────────────────────────────────────────── -->
	<section class="section mx-auto max-w-3xl px-4 sm:px-6">
		<p class="kicker">Questions</p>
		<h2 class="title">Common questions about the app.</h2>
		<div class="faqs">
			{#each data.faqs as faq (faq.question)}
				<details class="faq" name="mobile-faq">
					<summary>
						<span>{faq.question}</span>
						<span class="faq-icon" aria-hidden="true"></span>
					</summary>
					<p>{faq.answer}</p>
				</details>
			{/each}
		</div>
	</section>

	<!-- ── Dialects ──────────────────────────────────────────────────────── -->
	<section class="section mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
		<p class="kicker">Dialects</p>
		<h2 class="title">Pick the Arabic that fits you.</h2>
		<ul class="dialects">
			{#each dialectLinks as d (d.href)}
				<li>
					<a href={resolve(d.href)} class="dialect">
						<span class="dialect-flag" aria-hidden="true">{d.flag}</span>
						<span>
							<span class="dialect-name">{d.name}</span>
							<span class="dialect-note">{d.note}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<!-- ── Closing ───────────────────────────────────────────────────────── -->
	<section class="px-4 pb-10 sm:px-6 lg:px-8">
		<div class="finale">
			<h2 class="finale-title">Take your dialect with you.</h2>
			<p class="finale-sub">Free to start. No card needed.</p>
			<div class="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
				<AppStoreBadge
					campaign="mobile-app-footer"
					className="rounded-2xl !bg-white px-6 py-3 !text-black hover:-translate-y-0.5 hover:!bg-white/90"
				/>
				<a href={resolve('/signup')} class="finale-link">Or start on the web →</a>
			</div>
		</div>
	</section>
</div>

<style>
	.page {
		--accent: var(--brand);
		--hl: hsl(43 100% 60% / 0.55);
		overflow-x: clip;
	}
	:global([color-scheme='dark']) .page,
	:global([color-scheme='dim']) .page {
		--accent: hsl(200 60% 62%);
		--hl: hsl(43 90% 55% / 0.3);
	}

	/* ── Type ── */
	.kicker {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
	}
	.kicker::before {
		content: '';
		width: 1.75rem;
		height: 2px;
		border-radius: 2px;
		background: var(--accent);
	}
	.title {
		margin-top: 0.9rem;
		font-size: clamp(1.75rem, 1.3rem + 1.8vw, 2.6rem);
		font-weight: 600;
		line-height: 1.08;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}
	.body {
		margin-top: 1rem;
		font-size: 1.0625rem;
		line-height: 1.65;
		color: var(--text2);
	}
	.ink {
		/* app.css sets * { font-size: 16px }, so inline spans must opt back in. */
		font-size: inherit;
		background-image: linear-gradient(var(--hl), var(--hl));
		background-repeat: no-repeat;
		background-position: 0 88%;
		background-size: 100% 0.32em;
	}
	.link {
		font-weight: 600;
		color: var(--text1);
		text-decoration: underline;
		text-decoration-color: var(--tile6);
		text-decoration-thickness: 2px;
		text-underline-offset: 5px;
	}
	.link:hover {
		text-decoration-color: var(--accent);
	}

	/* ── Hero ── */
	.hero {
		display: grid;
		align-items: center;
		gap: 3rem;
		padding-top: 3rem;
		padding-bottom: 4rem;
	}
	@media (min-width: 1024px) {
		.hero {
			grid-template-columns: 1fr 1.1fr;
			padding-top: 4.5rem;
			padding-bottom: 5.5rem;
		}
	}
	.hero-title {
		margin-top: 1rem;
		font-size: clamp(2.5rem, 1.6rem + 3.6vw, 4.25rem);
		font-weight: 600;
		line-height: 1.02;
		letter-spacing: -0.035em;
		color: var(--text1);
	}
	.lede {
		margin-top: 1.25rem;
		max-width: 32rem;
		font-size: clamp(1.0625rem, 1rem + 0.35vw, 1.25rem);
		line-height: 1.6;
		color: var(--text2);
	}
	.rating {
		margin-top: 1.5rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9375rem;
		color: var(--text2);
	}
	.rating strong {
		font-size: inherit;
		color: var(--text1);
	}
	.stars {
		font-size: 1.15rem;
		letter-spacing: 0.1em;
		color: hsl(40 95% 50%);
	}
	.assure {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		color: var(--text2);
	}

	/* Three phones, fanned: the middle one in front. */
	.phones {
		position: relative;
		display: flex;
		justify-content: center;
		height: clamp(22rem, 60vw, 34rem);
	}
	.phone {
		position: absolute;
		top: 0;
		width: clamp(9.5rem, 26vw, 15rem);
		overflow: hidden;
		border-radius: 2rem;
		border: 7px solid hsl(200 30% 12%);
		background: hsl(200 30% 12%);
		box-shadow: 0 40px 70px -30px hsl(200 40% 8% / 0.6);
	}
	.phone img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 1.5rem;
	}
	.phone--0 {
		transform: translateX(-58%) translateY(8%) rotate(-7deg);
	}
	.phone--1 {
		z-index: 1;
	}
	.phone--2 {
		transform: translateX(58%) translateY(8%) rotate(7deg);
	}

	/* ── Perks ── */
	.band {
		border-block: 1px solid var(--tile4);
		background: var(--tile3);
	}
	.perks {
		display: grid;
		gap: 2rem;
		padding-block: 3rem;
	}
	@media (min-width: 640px) {
		.perks {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 1024px) {
		.perks {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	.perk-icon {
		font-size: 1.75rem;
		line-height: 1;
	}
	.perk-title {
		margin-top: 0.85rem;
		font-size: 1.0625rem;
		font-weight: 600;
		color: var(--text1);
	}
	.perk-body {
		margin-top: 0.4rem;
		line-height: 1.6;
		color: var(--text2);
	}

	/* ── Sections ── */
	.section {
		padding-block: clamp(3.5rem, 2.5rem + 4vw, 6rem) 0;
		scroll-margin-top: 4rem;
	}

	/* ── What makes it different ── */
	.reasons {
		margin-top: 2.5rem;
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 640px) {
		.reasons {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.reason {
		border-radius: 1.5rem;
		border: 1px solid var(--tile5);
		background: var(--tile3);
		padding: 1.5rem;
	}
	.reason-num {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--accent);
	}
	.reason h3,
	.how-step h3,
	.feature-list h3 {
		margin-top: 0.6rem;
		font-size: 1.1875rem;
		font-weight: 600;
		line-height: 1.25;
		color: var(--text1);
	}
	.reason p,
	.how-step p,
	.feature-list p {
		margin-top: 0.45rem;
		line-height: 1.6;
		color: var(--text2);
	}

	/* ── Features ── */
	.features {
		display: grid;
		align-items: center;
		gap: 3rem;
	}
	@media (min-width: 1024px) {
		.features {
			grid-template-columns: 1.3fr 1fr;
			gap: 4rem;
		}
	}
	.feature-list {
		margin-top: 2rem;
		display: grid;
		gap: 1.5rem;
	}
	@media (min-width: 640px) {
		.feature-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.feature-list a {
		font-size: inherit;
		color: var(--text1);
	}
	.feature-list a:hover {
		text-decoration: underline;
		text-decoration-color: var(--accent);
		text-underline-offset: 4px;
	}
	.feature-list a span {
		font-size: inherit;
		color: var(--accent);
	}
	.phone--solo {
		position: relative;
		justify-self: center;
		width: min(17rem, 70vw);
	}

	/* ── How it works ── */
	.band--section {
		margin-top: clamp(3.5rem, 2.5rem + 4vw, 6rem);
		padding-block: clamp(3rem, 2.5rem + 3vw, 5rem);
	}
	.how {
		margin-top: 2.5rem;
		display: grid;
		gap: 2rem;
	}
	@media (min-width: 768px) {
		.how {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.step-num--lg {
		width: 2.25rem;
		height: 2.25rem;
		font-size: 1rem;
	}

	/* ── In action ── */
	.screens {
		margin-top: 2.5rem;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 2rem 1rem;
	}
	@media (min-width: 1024px) {
		.screens {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 1.5rem;
		}
	}
	.phone--grid {
		position: relative;
		width: 100%;
		border-width: 5px;
		border-radius: 1.5rem;
	}
	.phone--grid img {
		border-radius: 1.1rem;
	}
	.screen-title {
		margin-top: 1rem;
		font-weight: 600;
		color: var(--text1);
	}
	.screen-body {
		margin-top: 0.25rem;
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--text2);
	}

	/* ── Reviews ── */
	.reviews-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem 2rem;
	}
	.rating--lg {
		margin-top: 0;
		font-size: 1.0625rem;
	}
	.reviews {
		margin-top: 2rem;
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 768px) {
		.reviews {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.review {
		border-radius: 1.25rem;
		border: 1px solid var(--tile5);
		background: var(--tile3);
		padding: 1.4rem;
		line-height: 1.6;
		color: var(--text1);
	}
	.review strong {
		font-size: inherit;
		font-weight: 600;
	}

	/* ── Dialects ── */
	.dialects {
		margin-top: 2rem;
		display: grid;
		gap: 0.75rem;
	}
	@media (min-width: 640px) {
		.dialects {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 1024px) {
		.dialects {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	.dialect {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		height: 100%;
		border-radius: 1.1rem;
		border: 2px solid var(--tile5);
		background: var(--tile3);
		padding: 0.9rem 1rem;
		box-shadow: 0 3px 0 var(--tile6);
		transition:
			transform 0.18s ease,
			border-color 0.18s ease;
	}
	.dialect:hover {
		transform: translateY(-2px);
		border-color: var(--text1);
	}
	.dialect-flag {
		font-size: 1.6rem;
		line-height: 1;
	}
	.dialect-name {
		display: block;
		font-weight: 600;
		color: var(--text1);
	}
	.dialect-note {
		display: block;
		font-size: 0.8125rem;
		color: var(--text2);
	}

	/* ── Install tabs ── */
	.install {
		margin-top: 2rem;
		border-radius: 1.5rem;
		border: 1px solid var(--tile5);
		background: var(--tile3);
		padding: 1rem;
	}
	@media (min-width: 640px) {
		.install {
			padding: 1.25rem;
		}
	}
	.tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.25rem;
		border-radius: 999px;
		background: var(--tile4);
		padding: 0.25rem;
	}
	.tab {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		padding: 0.55rem 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text2);
		transition:
			background-color 0.2s ease,
			color 0.2s ease;
	}
	.tab:hover {
		color: var(--text1);
	}
	.tab[aria-pressed='true'] {
		background: var(--text1);
		color: var(--tile1);
	}
	.steps {
		margin-top: 1.25rem;
		display: grid;
		gap: 0.85rem;
		padding: 0 0.25rem 0.25rem;
	}
	.step {
		display: flex;
		align-items: baseline;
		gap: 0.85rem;
		line-height: 1.55;
		color: var(--text1);
	}
	.step-num {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: var(--accent);
		font-size: 0.8125rem;
		font-weight: 600;
		color: #fff;
	}

	/* ── FAQ ── */
	.faqs {
		margin-top: 1.5rem;
		border-top: 1px solid var(--tile5);
	}
	.faq {
		border-bottom: 1px solid var(--tile5);
	}
	.faq summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 1.1rem 0;
		font-weight: 600;
		color: var(--text1);
		cursor: pointer;
		list-style: none;
	}
	.faq summary::-webkit-details-marker {
		display: none;
	}
	.faq-icon {
		position: relative;
		width: 0.85rem;
		height: 0.85rem;
		flex-shrink: 0;
	}
	.faq-icon::before,
	.faq-icon::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 0;
		width: 100%;
		height: 2px;
		border-radius: 2px;
		background: var(--text2);
		transition: transform 0.2s ease;
	}
	.faq-icon::after {
		transform: rotate(90deg);
	}
	.faq[open] .faq-icon::after {
		transform: rotate(0deg);
	}
	.faq p {
		padding-bottom: 1.1rem;
		line-height: 1.65;
		color: var(--text2);
	}

	/* ── Closing ── */
	.finale {
		margin: clamp(3.5rem, 2.5rem + 4vw, 6rem) auto 0;
		max-width: 72rem;
		border-radius: 2rem;
		background: var(--brand);
		padding: clamp(3rem, 2rem + 4vw, 5rem) 1.5rem;
		text-align: center;
		color: #fff;
	}
	.finale-title {
		font-size: clamp(1.9rem, 1.4rem + 2.4vw, 3rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.035em;
	}
	.finale-sub {
		margin-top: 0.85rem;
		font-size: 1.125rem;
		color: rgb(255 255 255 / 0.8);
	}
	.finale-link {
		font-weight: 600;
		color: #fff;
		text-decoration: underline;
		text-decoration-color: rgb(255 255 255 / 0.4);
		text-underline-offset: 5px;
	}
	.finale-link:hover {
		text-decoration-color: #fff;
	}

	a:focus-visible,
	button:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
	.finale a:focus-visible {
		outline-color: #fff;
	}
</style>
