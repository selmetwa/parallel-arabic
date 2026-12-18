<script lang="ts">
	import { resolve } from '$app/paths';
	import DialectFilter from '$lib/components/tutors/DialectFilter.svelte';
	import TutorCard from '$lib/components/tutors/TutorCard.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const steps = [
		{ n: '1', title: 'Choose a tutor', body: 'Read how they teach and their qualifications, and filter by the dialect you want.' },
		{ n: '2', title: 'Send a message', body: 'Tell them your level, your goals and when you are free, here or on WhatsApp.' },
		{ n: '3', title: 'Agree your lessons', body: 'The tutor replies to you directly. You agree the time, length and price together.' }
	];
</script>

<div class="tutors-page">
	<header class="head">
		<p class="eyebrow">Tutors</p>
		<h1>Online Arabic tutors</h1>
		<p class="lede">
			One-to-one lessons with teachers of Modern Standard Arabic (Fusha) and spoken dialects like Egyptian Arabic.
			Read how each tutor teaches, then send them a message. They reply to you directly.
		</p>
	</header>

	<DialectFilter current={null} counts={data.dialectCounts} total={data.total} />

	<ul class="tutor-grid">
		{#each data.tutors as tutor (tutor.slug)}
			<li><TutorCard {tutor} prefill={data.prefill} /></li>
		{/each}
	</ul>

	<section class="block">
		<h2>How lessons work</h2>
		<ol class="steps">
			{#each steps as s (s.n)}
				<li>
					<span class="step-n" aria-hidden="true">{s.n}</span>
					<div>
						<h3>{s.title}</h3>
						<p>{s.body}</p>
					</div>
				</li>
			{/each}
		</ol>
	</section>

	<section class="block">
		<h2>Fusha or a dialect?</h2>
		<div class="split">
			<div class="panel">
				<h3><a href={resolve('/tutors/[dialect=dialect]', { dialect: 'fusha' })}>Fusha tutors</a></h3>
				<p>
					Modern Standard Arabic is for reading, the news and formal Arabic, and it is the same across the Arab
					world. Choose it if you want to read and write, or follow formal speech.
				</p>
			</div>
			<div class="panel">
				<h3><a href={resolve('/tutors/[dialect=dialect]', { dialect: 'egyptian-arabic' })}>Egyptian Arabic tutors</a></h3>
				<p>
					A dialect is what people speak day to day. Egyptian Arabic is the most widely understood, from Egyptian
					film, TV and music. Choose a dialect if you want to talk with people.
				</p>
			</div>
		</div>
		<p class="note">
			Not sure? Many learners study both. Tell your tutor your goals and they will help you choose. Between
			lessons, practise speaking with the <a href={resolve('/tutor')}>conversation tutor</a>.
		</p>
	</section>

	<section class="block">
		<h2>Questions about learning with a tutor</h2>
		<div class="faq">
			{#each data.faqs as f (f.question)}
				<details>
					<summary>{f.question}</summary>
					<p>{f.answer}</p>
				</details>
			{/each}
		</div>
	</section>

	<p class="teach">
		Teach Arabic? <a href={resolve('/for-tutors')}>Get listed here and use Classroom with your students.</a>
	</p>
</div>
