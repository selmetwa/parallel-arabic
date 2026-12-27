<script lang="ts">
	import { resolve } from '$app/paths';
	import BlogArticle from '$lib/components/blog/BlogArticle.svelte';
	import { blogPosts } from '$lib/constants/blog-posts';

	const post = blogPosts.find((p) => p.slug === 'which-countries-speak-arabic')!;

	const regions: {
		name: string;
		countries: string;
		dialect: string;
		href?: '/darija' | '/egyptian-arabic' | '/levantine' | '/iraqi' | '/khaleeji' | '/saudi';
	}[] = [
		{ name: 'North Africa (the Maghreb)', countries: 'Morocco, Algeria, Tunisia, Libya, Mauritania', dialect: 'Maghrebi Arabic, such as Moroccan Darija. Mauritania speaks Hassaniya.', href: '/darija' },
		{ name: 'Egypt', countries: 'Egypt', dialect: 'Egyptian Arabic, the most widely understood dialect, thanks to Egyptian film and TV.', href: '/egyptian-arabic' },
		{ name: 'Sudan', countries: 'Sudan', dialect: 'Sudanese Arabic, close to Egyptian.' },
		{ name: 'The Levant', countries: 'Lebanon, Syria, Jordan, Palestine', dialect: 'Levantine Arabic.', href: '/levantine' },
		{ name: 'Iraq', countries: 'Iraq', dialect: 'Iraqi (Mesopotamian) Arabic.', href: '/iraqi' },
		{ name: 'The Gulf', countries: 'Kuwait, Bahrain, Qatar, the UAE, Oman', dialect: 'Gulf (Khaleeji) Arabic.', href: '/khaleeji' },
		{ name: 'Saudi Arabia', countries: 'Saudi Arabia', dialect: 'Najdi in the centre, Hijazi in the west, Gulf Arabic in the east.', href: '/saudi' },
		{ name: 'Yemen', countries: 'Yemen', dialect: 'Yemeni Arabic, with several regional dialects.' },
		{ name: 'The Horn of Africa', countries: 'Somalia, Djibouti, Comoros', dialect: 'Arabic is official alongside Somali, French or Comorian, mostly used in religion and education.' }
	];
</script>

<BlogArticle {post} subtitle="The 22 Arab League countries, and which dialect each one speaks.">
	<p>
		Arabic is an official language in <strong>22 countries</strong>, the members of the Arab League,
		and is spoken by around 400 million people. It is also official in Chad and is one of the six
		official languages of the United Nations.
	</p>
	<p>
		Every one of these countries uses <strong>Modern Standard Arabic</strong> for writing, the news
		and official life. But in each one, people speak a local dialect at home, and the dialects can
		be very different from each other.
	</p>

	<h2>The 22 Arabic-speaking countries</h2>
	<p>
		Algeria, Bahrain, Comoros, Djibouti, Egypt, Iraq, Jordan, Kuwait, Lebanon, Libya, Mauritania,
		Morocco, Oman, Palestine, Qatar, Saudi Arabia, Somalia, Sudan, Syria, Tunisia, the United Arab
		Emirates and Yemen.
	</p>

	<h2>Which dialect each country speaks</h2>
	<div class="not-prose space-y-3">
		{#each regions as region (region.name)}
			<div class="rounded-xl border border-tile-500 bg-tile-300 p-4">
				<p class="font-semibold text-text-300">{region.name}</p>
				<p class="text-sm text-text-200">{region.countries}</p>
				<p class="mt-1 text-text-300">
					{region.dialect}
					{#if region.href}
						<a class="underline" href={resolve(region.href)}>Learn it</a>
					{/if}
				</p>
			</div>
		{/each}
	</div>

	<h2>Can all Arabic speakers understand each other?</h2>
	<p>
		Mostly. Neighbouring dialects are easy to understand, and almost everyone understands Egyptian
		and Levantine from TV and music. The biggest gap is between the Maghreb and the East: a
		Moroccan and an Iraqi speaking their own dialects can find each other hard to follow, and often
		switch toward Standard Arabic or a more neutral way of speaking.
	</p>

	<h2>Which Arabic should I learn?</h2>
	<p>
		Pick the dialect of the people you want to talk to. If you don't have a particular country in
		mind, Egyptian or Levantine are understood most widely. Learn Modern Standard Arabic if you
		mainly want to read. <a href={resolve('/arabic-dialects')}>The Arabic dialects explained</a>
		compares them side by side, and you can hear the difference on the
		<a href={resolve('/how-to-say/[slug]', { slug: 'hello' })}>hello</a> and
		<a href={resolve('/how-to-say/[slug]', { slug: 'thank-you' })}>thank you</a> pages, which show
		every dialect at once.
	</p>
</BlogArticle>
