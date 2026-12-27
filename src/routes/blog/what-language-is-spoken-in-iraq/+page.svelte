<script lang="ts">
	import { resolve } from '$app/paths';
	import BlogArticle from '$lib/components/blog/BlogArticle.svelte';
	import { blogPosts } from '$lib/constants/blog-posts';

	const post = blogPosts.find((p) => p.slug === 'what-language-is-spoken-in-iraq')!;
</script>

<BlogArticle {post} subtitle="Arabic and Kurdish, and the Iraqi Arabic people actually speak at home.">
	<p>
		Iraq has two official languages, <strong>Arabic</strong> and <strong>Kurdish</strong>. Most
		Iraqis speak Arabic as their first language, and Kurdish is the main language of the Kurdistan
		Region in the north. Turkmen and Syriac are also official in the areas where their speakers
		live, and Armenian and Mandaic are spoken by smaller communities.
	</p>

	<h2>Which Arabic do Iraqis speak?</h2>
	<p>
		Day to day, Iraqis speak <strong>Iraqi Arabic</strong>, sometimes called Mesopotamian Arabic.
		Modern Standard Arabic is what you see in newspapers, hear on the news and learn at school, but
		nobody chats in it. A conversation in Baghdad sounds quite different from a textbook:
	</p>
	<ul>
		<li>
			<span class="ar-text" lang="ar">شلونَك؟</span> <strong>shloonak?</strong>, "how are you?",
			instead of the Standard <em>kayfa 7aaluk?</em>
		</li>
		<li>
			<span class="ar-text" lang="ar">شكو ماكو؟</span> <strong>shaku maku?</strong>, "what's up?",
			literally "what's there, what isn't?"
		</li>
		<li><span class="ar-text" lang="ar">آني</span> <strong>aani</strong> for "I", where Standard Arabic has <em>ana</em>.</li>
		<li>
			ك is often said "ch" and ق is said "g": <strong>chalb</strong> (dog),
			<strong>gaal</strong> (he said).
		</li>
	</ul>

	<h2>Dialects inside Iraq</h2>
	<ul>
		<li>
			<strong>Baghdadi</strong>: the dialect of the capital, and the one most learners start with.
			It's what you hear in most Iraqi TV and music.
		</li>
		<li>
			<strong>Southern</strong> (Basra, Nasiriyah): closer to Gulf Arabic, and understood easily in
			Kuwait.
		</li>
		<li>
			<strong>Northern</strong> (Mosul, Tikrit): an older "qeltu" type of dialect that keeps the ق
			sound and sounds a little like Levantine.
		</li>
	</ul>

	<h2>Kurdish in Iraq</h2>
	<p>
		In the Kurdistan Region (Erbil, Sulaymaniyah, Duhok), Kurdish is the language of government,
		schools and daily life. Two varieties are spoken: <strong>Sorani</strong> around Erbil and
		Sulaymaniyah, written in Arabic script, and <strong>Kurmanji</strong> (Badini) around Duhok. Many
		Kurds also speak Arabic, especially older people and those who work in Baghdad.
	</p>

	<h2>Will other Arabs understand Iraqi Arabic?</h2>
	<p>
		Gulf Arabs understand it well, and Levantines mostly do. Egyptians and Moroccans may need a
		moment, because Iraqi vocabulary is distinctive. Iraqis, for their part, understand Egyptian and
		Levantine easily from TV.
	</p>

	<h2>Learning Iraqi Arabic</h2>
	<p>
		If you want to talk with Iraqi family, friends or colleagues, learn Iraqi Arabic, not Standard
		Arabic. The <a href={resolve('/iraqi')}>Iraqi Arabic course</a> teaches the Baghdadi dialect from
		the first lesson, with everyday phrases like
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'iraqi', phrase: 'how-are-you' })}>how are you</a> and
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'iraqi', phrase: 'thank-you' })}>thank you</a>. To see how
		Iraqi compares with the other dialects, read
		<a href={resolve('/arabic-dialects')}>the Arabic dialects explained</a>.
	</p>
</BlogArticle>
