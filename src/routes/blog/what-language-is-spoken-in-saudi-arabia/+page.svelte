<script lang="ts">
	import { resolve } from '$app/paths';
	import BlogArticle from '$lib/components/blog/BlogArticle.svelte';
	import { blogPosts } from '$lib/constants/blog-posts';

	const post = blogPosts.find((p) => p.slug === 'what-language-is-spoken-in-saudi-arabia')!;
</script>

<BlogArticle {post} subtitle="Arabic, and the four very different ways Saudis speak it.">
	<p>
		The official language of Saudi Arabia is <strong>Arabic</strong>, and it is the only one. But
		the Arabic Saudis speak at home is not the Standard Arabic of newspapers and the Quran: each
		region has its own dialect. English is widely used in business, and the country's large
		foreign workforce speaks Urdu, Hindi, Bengali, Tagalog, Malayalam and many other languages.
	</p>

	<h2>The main Saudi dialects</h2>
	<ul>
		<li>
			<strong>Najdi</strong>, in the centre around Riyadh. The dialect of the capital and of much
			Saudi TV. "Where are you?" is <span class="ar-text" lang="ar">وينك؟</span>
			<strong>weenak?</strong>, and "what?" is <span class="ar-text" lang="ar">وش</span>
			<strong>wesh</strong>.
		</li>
		<li>
			<strong>Hijazi</strong>, in the west: Jeddah, Mecca and Medina. Centuries of pilgrims and
			trade made it a mixed, city dialect, and it's the easiest Saudi dialect for other Arabs to
			understand. "Where are you?" is <span class="ar-text" lang="ar">فينك؟</span>
			<strong>feenak?</strong>, "what?" is <span class="ar-text" lang="ar">إيش</span>
			<strong>eesh</strong>, and "now" is <span class="ar-text" lang="ar">دحين</span>
			<strong>da7een</strong>.
		</li>
		<li>
			<strong>Gulf</strong>, in the Eastern Province (Dammam, Al-Ahsa, Qatif). Close to the Arabic
			of Bahrain, Kuwait and Qatar.
		</li>
		<li>
			<strong>Southern</strong>, in Asir, Jazan and Najran. Closer to Yemeni Arabic, and the hardest
			for outsiders.
		</li>
	</ul>

	<h2>What all Saudi dialects share</h2>
	<ul>
		<li>ق is usually said "g": <strong>gahwa</strong> (coffee), not qahwa.</li>
		<li>
			<span class="ar-text" lang="ar">أبغى</span> <strong>abgha</strong> (Hijaz) or
			<span class="ar-text" lang="ar">أبي</span> <strong>abi</strong> (Najd) for "I want".
		</li>
		<li>
			Thanks are often a blessing: <span class="ar-text" lang="ar">ما قصرت</span>
			<strong>ma gassart</strong>, "you did more than enough".
		</li>
	</ul>

	<h2>Do I need Standard Arabic in Saudi Arabia?</h2>
	<p>
		For reading signs, forms and the news, yes. For talking to people, no: a Saudi dialect will get
		you much further, and Saudis appreciate it. Most visitors and expats start with Hijazi or Najdi,
		depending on whether they live in Jeddah or Riyadh.
	</p>

	<h2>Learning Saudi Arabic</h2>
	<p>
		The <a href={resolve('/saudi')}>Saudi Arabic course</a> teaches Hijazi, the dialect of Jeddah,
		with everyday phrases like
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'saudi', phrase: 'hello' })}>hello</a>,
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'saudi', phrase: 'thank-you' })}>thank you</a>
		and
		<a href={resolve('/[dialect=dialect]/phrases/[phrase]', { dialect: 'saudi', phrase: 'where-are-you' })}>where are you?</a>.
		For the Arabic of Riyadh and the Eastern Province, the
		<a href={resolve('/khaleeji')}>Gulf Arabic course</a> is close.
	</p>
</BlogArticle>
