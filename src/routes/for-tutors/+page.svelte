<script lang="ts">
	import { page } from '$app/state';
	import TutorWaitlistForm from '$lib/components/classroom/TutorWaitlistForm.svelte';

	// ?ref=about / ?ref=features from the CTAs on those pages.
	const ref = page.url.searchParams.get('ref');
	const source = ref === 'about' || ref === 'features' ? ref : 'for-tutors';

	const steps = [
		{ n: '1', title: 'Add your students', body: 'Name and dialect. Send them an invite link on WhatsApp, email or wherever you already talk.' },
		{ n: '2', title: 'Upload the class doc', body: 'Paste it, upload the PDF or Word file, or snap a photo of the whiteboard. One upload per class.' },
		{ n: '3', title: 'Assign practice', body: 'Pick a lesson, sentence practice, a game, speaking or a story, built from that class only.' },
		{ n: '4', title: 'See the results', body: 'Every answer is graded. You see the score, what they got wrong and what they wrote.' }
	];

	const features = [
		{
			title: 'A clean lesson sheet from every class',
			body: 'Words get tashkeel, transliteration and English. Grammar points get a short explanation and the sentences you used in class, translated. You and your student see the same sheet.'
		},
		{
			title: 'Your class list, by dialect',
			body: 'Egyptian, Levantine, Darija, Iraqi, Gulf, Saudi or Fusha. Each student has a dialect tag, and everything made for them is in that dialect.'
		},
		{
			title: 'Five kinds of homework',
			body: 'Step-by-step lessons, sentence building and typing, word games, speaking practice and short stories with questions. All made from the words and grammar of that class.'
		},
		{
			title: 'Graded and reported back',
			body: 'Answers are checked as your student goes. You get the score, every wrong answer, and a list of the words they keep missing, ready for your next class.'
		},
		{
			title: 'An AI Tutor that stays on your lesson',
			body: 'Students can chat by text or voice with an AI Tutor that only uses the words and grammar from that class, and pushes them to use what you taught.'
		},
		{
			title: 'Free for you and your students',
			body: 'No cost to tutors, and your students don’t need a subscription to do the work you give them.'
		}
	];

	const faqs = [
		{
			q: 'What does “beta” mean here?',
			a: 'Classroom works, but it’s new. We’re letting tutors in a few at a time so we can talk to each of you and fix what gets in the way. Things will change based on what you tell us.'
		},
		{
			q: 'Does it cost anything?',
			a: 'No. Classroom is free for tutors, and your students can do everything you assign without paying.'
		},
		{
			q: 'My notes are a mess. Will it still work?',
			a: 'That’s what it’s for. Half-translated words, tables with empty cells, a grammar point that only shows up in the examples, typos: it sorts them into words, grammar points and sentences, and you tick what to keep.'
		},
		{
			q: 'Which dialects?',
			a: 'Egyptian, Levantine, Moroccan Darija, Iraqi, Gulf (Khaleeji), Saudi (Hijazi) and Modern Standard Arabic.'
		},
		{
			q: 'What can I see about my students?',
			a: 'The sessions you share, the work you assign and how they did on it, and their chats about your lessons. The rest of what they do in the app stays private. Students can leave your class at any time.'
		},
		{
			q: 'Do I need to change how I teach?',
			a: 'No. Keep teaching the way you do and keep your shared doc. Classroom works with what happens after the lesson.'
		}
	];
</script>

<div class="tutors">
	<!-- Hero -->
	<header class="hero">
		<div class="hero-lines" aria-hidden="true"></div>
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<div class="hero-grid">
				<div>
					<p class="kicker">For Arabic tutors <span class="beta">Beta</span></p>
					<h1 class="hero-title">
						From messy class notes to <span class="hl">homework that grades itself</span>.
					</h1>
					<p class="lede">
						Upload the doc you wrote during class. Classroom turns it into a clean lesson sheet,
						practice built from that lesson only, and a report on how your student did.
					</p>
					<div class="hero-form">
						<TutorWaitlistForm {source} compact />
						<p class="fine">Free for tutors and their students. We’re opening spots a few at a time.</p>
					</div>
				</div>

				<!-- Before / after -->
				<div class="ba" aria-label="A messy class doc turned into a lesson sheet">
					<div class="doc">
						<p class="doc-label">Your class doc</p>
						<div class="doc-body" lang="ar" dir="rtl">
							<p>قمور - قمورة - قمامير good looking</p>
							<p>قبض to get salary</p>
							<p>اية اللي خلاكي متأخرة انهاردة ؟</p>
							<p>خلى - ي &nbsp; Make someone (feel/do)</p>
							<p>القهوة الصبح بتخليني مركز</p>
							<p>خلي بالك خلي بالِك خلوا بالكوا</p>
						</div>
					</div>
					<div class="arrow" aria-hidden="true">↓</div>
					<div class="sheet">
						<p class="doc-label">Lesson sheet</p>
						<div class="sheet-row">
							<span class="ar" lang="ar" dir="rtl">قَمُّور · قَمُّورَة · قَمَامِير</span>
							<span class="tr">2ammoor · 2ammoora · 2amameer</span>
							<span class="en">good-looking (m · f · pl)</span>
						</div>
						<div class="sheet-row">
							<span class="ar" lang="ar" dir="rtl">قَبَض</span>
							<span class="tr">2abad</span>
							<span class="en">to get paid</span>
						</div>
						<div class="sheet-grammar">
							<p class="g-title">خَلَّى: to make someone feel or do, to let, to keep</p>
							<p class="g-ex">
								<span lang="ar" dir="rtl">القهوة الصبح بتخلّيني مركّز</span>
								<span class="en">Coffee in the morning makes me focused.</span>
							</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	</header>

	<!-- How it works -->
	<section class="section section--band">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<p class="kicker">How it works</p>
			<h2 class="title">Ten minutes after class, your student has homework.</h2>
			<ol class="steps">
				{#each steps as s (s.n)}
					<li class="step">
						<span class="step-n">{s.n}</span>
						<h3>{s.title}</h3>
						<p>{s.body}</p>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- Features -->
	<section class="section">
		<div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
			<p class="kicker">What you get</p>
			<h2 class="title">Everything between lessons, in one place.</h2>
			<ul class="features">
				{#each features as f (f.title)}
					<li class="feature">
						<h3>{f.title}</h3>
						<p>{f.body}</p>
					</li>
				{/each}
			</ul>
		</div>
	</section>

	<!-- FAQ -->
	<section class="section section--band">
		<div class="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
			<p class="kicker">Questions</p>
			<h2 class="title">Before you join</h2>
			<div class="faqs">
				{#each faqs as f (f.q)}
					<details>
						<summary>{f.q}</summary>
						<p>{f.a}</p>
					</details>
				{/each}
			</div>
		</div>
	</section>

	<!-- Waitlist -->
	<section class="px-4 py-10 sm:px-6 lg:px-8" id="waitlist">
		<div class="finale">
			<div class="finale-lines" aria-hidden="true"></div>
			<p class="beta beta--light">Beta</p>
			<h2 class="finale-title">Join the Classroom beta</h2>
			<p class="finale-sub">Tell us a little about how you teach. We’ll email you when your spot is ready.</p>
			<div class="finale-form">
				<TutorWaitlistForm {source} onBrand />
			</div>
		</div>
	</section>
</div>

<style>
	.tutors {
		--accent: var(--brand);
		--hl: hsl(43 100% 60% / 0.55);
		overflow-x: clip;
	}
	:global([color-scheme='dark']) .tutors,
	:global([color-scheme='dim']) .tutors {
		--accent: hsl(200 60% 62%);
		--hl: hsl(43 90% 55% / 0.3);
	}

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
		flex-shrink: 0;
		width: 1.75rem;
		height: 2px;
		border-radius: 2px;
		background: var(--accent);
	}
	.beta {
		display: inline-block;
		border-radius: 999px;
		border: 1.5px solid var(--accent);
		padding: 0.1rem 0.6rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.beta--light {
		border-color: rgb(255 255 255 / 0.6);
		color: #fff;
	}
	.title {
		margin-top: 0.9rem;
		max-width: 40rem;
		font-size: clamp(1.9rem, 1.35rem + 2.2vw, 3rem);
		font-weight: 600;
		line-height: 1.06;
		letter-spacing: -0.03em;
		color: var(--text1);
		text-wrap: balance;
	}
	.hl {
		background-image: linear-gradient(var(--hl), var(--hl));
		background-repeat: no-repeat;
		background-position: 0 88%;
		background-size: 100% 0.32em;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}

	/* Hero */
	.hero {
		position: relative;
		isolation: isolate;
		overflow: hidden;
	}
	.hero-lines {
		position: absolute;
		inset: 0;
		z-index: -1;
		background-image: repeating-linear-gradient(
			to bottom,
			transparent 0 calc(2.75rem - 1px),
			var(--tile4) calc(2.75rem - 1px) 2.75rem
		);
		mask-image: radial-gradient(ellipse 75% 65% at 25% 30%, #000 10%, transparent 70%);
		-webkit-mask-image: radial-gradient(ellipse 75% 65% at 25% 30%, #000 10%, transparent 70%);
		opacity: 0.6;
	}
	.hero-grid {
		display: grid;
		align-items: center;
		gap: 3rem;
		padding-block: 2.5rem 4.5rem;
	}
	@media (min-width: 1280px) {
		.hero-grid {
			grid-template-columns: 1.05fr 1fr;
			padding-block: 5rem 6rem;
		}
	}
	.hero-title {
		margin-top: 1.1rem;
		font-size: clamp(2.3rem, 1.5rem + 3.4vw, 4rem);
		font-weight: 600;
		line-height: 1.04;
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
	.hero-form {
		margin-top: 2rem;
		max-width: 34rem;
	}
	.fine {
		margin-top: 0.75rem;
		font-size: 0.875rem;
		color: var(--text2);
	}

	/* Before / after */
	.ba {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.75rem;
	}
	.doc,
	.sheet {
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		padding: 1.1rem 1.25rem;
	}
	.doc {
		background: var(--tile2);
		transform: rotate(-1deg);
	}
	.sheet {
		background: var(--tile1);
		box-shadow: 0 20px 40px -24px color-mix(in srgb, var(--text1) 45%, transparent);
	}
	.doc-label {
		margin-bottom: 0.6rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--text2);
	}
	.doc-body {
		font-family: 'Courier New', monospace;
		font-size: 0.95rem;
		line-height: 1.7;
		color: var(--text2);
	}
	.arrow {
		align-self: center;
		font-size: 1.5rem;
		color: var(--accent);
	}
	.sheet-row {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.1rem;
		padding-block: 0.55rem;
		border-bottom: 1px solid var(--tile4);
	}
	@media (min-width: 640px) {
		.sheet-row {
			grid-template-columns: 1.2fr 1fr 1fr;
			align-items: baseline;
			gap: 0.75rem;
		}
	}
	.ar {
		font-size: 1.15rem;
		color: var(--text1);
	}
	.tr {
		font-size: 0.875rem;
		font-style: italic;
		color: var(--text2);
	}
	.en {
		font-size: 0.875rem;
		color: var(--text2);
	}
	.sheet-grammar {
		margin-top: 0.75rem;
		border-radius: 0.75rem;
		background: var(--tile2);
		padding: 0.75rem 0.9rem;
	}
	.g-title {
		font-weight: 600;
		color: var(--text1);
	}
	.g-ex {
		margin-top: 0.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		font-size: 1.05rem;
		color: var(--text1);
	}

	/* Sections */
	.section {
		padding-block: clamp(3.5rem, 2.5rem + 4vw, 6rem);
	}
	.section--band {
		border-block: 1px solid var(--tile4);
		background: var(--tile3);
	}
	.steps {
		margin-top: 2.5rem;
		display: grid;
		gap: 1rem;
		list-style: none;
		padding: 0;
	}
	@media (min-width: 640px) {
		.steps {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1024px) {
		.steps {
			grid-template-columns: repeat(4, 1fr);
		}
	}
	.step {
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile1);
		padding: 1.25rem;
	}
	.step-n {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: var(--text1);
		color: var(--tile1);
		font-weight: 700;
	}
	.step h3,
	.feature h3 {
		margin-top: 0.85rem;
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--text1);
	}
	.step p,
	.feature p {
		margin-top: 0.4rem;
		line-height: 1.6;
		color: var(--text2);
	}
	.features {
		margin-top: 2.5rem;
		display: grid;
		gap: 1rem;
		list-style: none;
		padding: 0;
	}
	@media (min-width: 640px) {
		.features {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1024px) {
		.features {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.feature {
		border-radius: 1.25rem;
		border: 1px solid var(--tile4);
		background: var(--tile2);
		padding: 0.5rem 1.25rem 1.4rem;
		border-top: 3px solid var(--accent);
	}

	.faqs {
		margin-top: 2rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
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

	/* Closing waitlist */
	.finale {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		max-width: 72rem;
		margin-inline: auto;
		border-radius: 2rem;
		background: var(--brand);
		padding: clamp(3rem, 2rem + 4vw, 5.5rem) 1.25rem;
		text-align: center;
		color: #fff;
	}
	.finale-lines {
		position: absolute;
		inset: 0;
		z-index: -1;
		background-image: repeating-linear-gradient(
			to bottom,
			transparent 0 calc(2.75rem - 1px),
			rgb(255 255 255 / 0.08) calc(2.75rem - 1px) 2.75rem
		);
		mask-image: radial-gradient(ellipse at 50% 40%, #000 20%, transparent 75%);
		-webkit-mask-image: radial-gradient(ellipse at 50% 40%, #000 20%, transparent 75%);
	}
	.finale-title {
		margin-top: 1rem;
		font-size: clamp(2rem, 1.4rem + 2.6vw, 3.25rem);
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.035em;
	}
	.finale-sub {
		margin-top: 0.9rem;
		font-size: 1.0625rem;
		color: rgb(255 255 255 / 0.85);
	}
	.finale-form {
		margin: 2rem auto 0;
		max-width: 44rem;
		text-align: left;
	}

	summary:focus-visible {
		outline: 2px solid var(--text1);
		outline-offset: 3px;
	}
</style>
