<script lang="ts">
	import { resolve } from '$app/paths';
	import TutorProfileForm from '$lib/components/tutors/TutorProfileForm.svelte';

	let done = $state<string | null>(null);
</script>

<div class="tutors-page">
	<header class="head">
		<p class="eyebrow"><a href={resolve('/tutors')}>Tutors</a></p>
		<h1>Get listed as an Arabic tutor</h1>
		<p class="lede">
			Students on Parallel Arabic find tutors by dialect and message them directly. Tell them how you teach, and
			we'll review your profile before it goes live. Listing is free.
		</p>
	</header>

	{#if done}
		<section class="empty" role="status">
			<h2>Almost there</h2>
			<p>{done}</p>
			<ul class="empty-links"><li><a href={resolve('/tutors')}>Back to the tutor directory</a></li></ul>
		</section>
	{:else}
		<TutorProfileForm mode="apply" action="?/submit" onSaved={(m) => (done = m)} />
		<p class="teach">
			Already listed? <a href={resolve('/tutors/edit')}>Get a link to edit your profile.</a>
		</p>
	{/if}
</div>
