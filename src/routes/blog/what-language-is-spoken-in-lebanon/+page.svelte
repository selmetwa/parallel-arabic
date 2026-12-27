<script lang="ts">
	import { resolve } from '$app/paths';
	import BlogArticle from '$lib/components/blog/BlogArticle.svelte';
	import { blogPosts } from '$lib/constants/blog-posts';

	const post = blogPosts.find((p) => p.slug === 'what-language-is-spoken-in-lebanon')!;
</script>

<BlogArticle {post} subtitle="Arabic, French and English, often in the same sentence.">
	<p>
		The official language of Lebanon is <strong>Arabic</strong>. In daily life, Lebanese people
		speak <strong>Lebanese Arabic</strong>, a Levantine dialect, and many also speak
		<strong>French</strong> and <strong>English</strong>. Armenian is spoken by the Armenian
		community, especially around Bourj Hammoud.
	</p>

	<h2>"Hi, kifak, ça va?"</h2>
	<p>
		That greeting, English then Arabic then French, is the most famous example of how Lebanese
		people mix languages. Switching mid-sentence is completely normal, especially in Beirut. Some
		French and English words are simply part of Lebanese Arabic now:
	</p>
	<ul>
		<li><strong>merci</strong> for thank you, as often as shukran</li>
		<li><strong>bonjour</strong> and <strong>bonsoir</strong> as greetings</li>
		<li><strong>ascenseur</strong> (lift), <strong>cuisine</strong> (kitchen), <strong>okay</strong>, <strong>sorry</strong></li>
	</ul>

	<h2>What Lebanese Arabic sounds like</h2>
	<ul>
		<li>
			<span class="ar-text" lang="ar">كيفك؟</span> <strong>kifak? / kifik?</strong>, "how are you?"
			to a man or a woman.
		</li>
		<li><span class="ar-text" lang="ar">شو</span> <strong>shu</strong>, "what".</li>
		<li><span class="ar-text" lang="ar">بدّي</span> <strong>baddi</strong>, "I want".</li>
		<li>
			ق becomes a glottal stop: <strong>2albi</strong> (my heart), not qalbi. That's why you'll see
			the number 2 in chat-alphabet spellings.
		</li>
	</ul>

	<h2>Lebanese, Syrian, Jordanian, Palestinian</h2>
	<p>
		Lebanese Arabic is one of the Levantine dialects, with Syrian, Jordanian and Palestinian. They
		are very close, so if you learn one you can talk to people from all four countries. The
		differences are mostly accent and a handful of words.
	</p>

	<h2>Learning Lebanese Arabic</h2>
	<p>
		The <a href={resolve('/levantine')}>Levantine Arabic course</a> teaches the Arabic spoken in
		Lebanon, Syria, Jordan and Palestine, with phrases like
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'levantine', phrase: 'how-are-you' })}>how are you</a>
		and
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'levantine', phrase: 'i-love-you' })}>I love you</a>.
		To see how it compares with Egyptian, read
		<a href={resolve('/egyptian-arabic-vs-levantine')}>Egyptian vs Levantine Arabic</a>.
	</p>
</BlogArticle>
