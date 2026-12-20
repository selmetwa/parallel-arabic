<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="tutors-page">
	<section class="empty" role="status">
		{#if data.confirmed}
			<h2>Thanks, {data.firstName}. Your profile is in review.</h2>
			<p>We'll email you as soon as it's live in the directory, with a private link to edit it.</p>
		{:else}
			<h2>This link has expired or was already used</h2>
			<p>Confirmation links work once, for 48 hours. If your profile isn't confirmed yet, apply again.</p>
		{/if}
		<ul class="empty-links">
			<li><a href={resolve('/tutors')}>See the tutor directory</a></li>
			{#if !data.confirmed}<li><a href={resolve('/tutors/apply')}>Apply again</a></li>{/if}
		</ul>
	</section>
</div>
