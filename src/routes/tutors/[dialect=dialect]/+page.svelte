<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import DialectFilter from '$lib/components/tutors/DialectFilter.svelte';
	import TutorCard from '$lib/components/tutors/TutorCard.svelte';
	import { hasGrammar } from '$lib/data/grammar/topics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="tutors-page">
	<header class="head">
		<p class="eyebrow"><a href={resolve('/tutors')}>Tutors</a></p>
		<h1>{data.copy.heading}</h1>
		<p class="lede">{data.copy.intro}</p>
	</header>

	<DialectFilter current={data.dialect} counts={data.dialectCounts} total={data.total} />

	{#if data.tutors.length === 0}
		<section class="empty">
			<h2>No {data.shortName} tutors yet</h2>
			<p>We're adding teachers. In the meantime:</p>
			<ul class="empty-links">
				<li><a href={resolve('/tutors')}>See all tutors</a></li>
				<li><a href={resolve('/tutor')}>Practise speaking {data.shortName} with the conversation tutor</a></li>
				<li><a href={resolve('/for-tutors')}>Teach {data.shortName}? Get listed</a></li>
			</ul>
		</section>
	{:else}
		<ul class="tutor-grid">
			{#each data.tutors as tutor (tutor.slug)}
				<li><TutorCard {tutor} prefill={data.prefill} /></li>
			{/each}
		</ul>
	{/if}

	<section class="block related">
		<h2>Practise {data.shortName} between lessons</h2>
		<ul class="empty-links">
			<li><a href={resolve(`/${data.dialect}` as Pathname)}>Learn {data.dialectName}: lessons, phrases and stories</a></li>
			{#if hasGrammar(data.dialect)}
				<li><a href={resolve('/grammar/[dialect=dialect]', { dialect: data.dialect })}>{data.dialectName} grammar, explained in plain English</a></li>
			{/if}
			<li><a href={resolve('/tutor')}>Speak {data.shortName} with the conversation tutor</a></li>
		</ul>
	</section>

	<p class="teach">
		Teach {data.shortName}? <a href={resolve('/for-tutors')}>Get listed here and use Classroom with your students.</a>
	</p>
</div>
