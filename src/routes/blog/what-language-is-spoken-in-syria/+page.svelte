<script lang="ts">
	import { resolve } from '$app/paths';
	import BlogArticle from '$lib/components/blog/BlogArticle.svelte';
	import { blogPosts } from '$lib/constants/blog-posts';

	const post = blogPosts.find((p) => p.slug === 'what-language-is-spoken-in-syria')!;
</script>

<BlogArticle {post} subtitle="Syrian Arabic, plus Kurdish, Armenian and one of the last villages that speaks Aramaic.">
	<p>
		The official language of Syria is <strong>Arabic</strong>, and almost every Syrian speaks it. In
		daily life that means <strong>Syrian Arabic</strong>, a Levantine dialect, not the Standard
		Arabic of books and the news. Syria also has several minority languages:
		<strong>Kurdish</strong> in the north-east, <strong>Armenian</strong> (especially in Aleppo),
		and <strong>Aramaic</strong>, still spoken in Maaloula and two nearby villages near Damascus.
		Circassian and Turkmen are spoken by smaller communities.
	</p>

	<h2>Damascus and Aleppo</h2>
	<ul>
		<li>
			<strong>Damascene</strong> is the best-known Syrian dialect, thanks to Syrian TV dramas that
			are watched across the Arab world. It is soft, with ق said as a glottal stop.
		</li>
		<li>
			<strong>Aleppine</strong>, in the north, has its own accent and vocabulary, and some Turkish
			loanwords.
		</li>
		<li>
			Rural and eastern areas (Deir ez-Zor, the Euphrates valley) speak dialects closer to Iraqi
			Arabic.
		</li>
	</ul>

	<h2>Everyday Syrian Arabic</h2>
	<ul>
		<li><span class="ar-text" lang="ar">شلونك؟</span> <strong>shlonak?</strong> or <span class="ar-text" lang="ar">كيفك؟</span> <strong>kifak?</strong>, "how are you?"</li>
		<li><span class="ar-text" lang="ar">هلّق</span> <strong>halla2</strong>, "now".</li>
		<li><span class="ar-text" lang="ar">كتير</span> <strong>kteer</strong>, "very, a lot".</li>
		<li><span class="ar-text" lang="ar">يعطيك العافية</span> <strong>ya3teek el3afye</strong>, the everyday "thanks for your work".</li>
	</ul>

	<h2>Syrian vs Lebanese, Jordanian and Palestinian</h2>
	<p>
		Syrian Arabic belongs to the Levantine group with Lebanese, Jordanian and Palestinian. Speakers
		understand each other without effort, so learning Levantine Arabic lets you talk to Syrians
		anywhere, including the large Syrian communities in Germany, Turkey and Lebanon.
	</p>

	<h2>Learning Syrian Arabic</h2>
	<p>
		The <a href={resolve('/levantine')}>Levantine Arabic course</a> covers the Arabic spoken in Syria,
		Lebanon, Jordan and Palestine, with phrases like
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'levantine', phrase: 'hello' })}>hello</a>
		and
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'levantine', phrase: 'thank-you' })}>thank you</a>.
	</p>
</BlogArticle>
