<script lang="ts">
	import { GUIDED_OPEN } from '$lib/constants/feature-flags';
	import { resolve } from '$app/paths';
	import Tooltip from './Tooltip.svelte';
	import AppStoreBadge from './AppStoreBadge.svelte';
	import { POPULAR_PHRASES } from '$lib/constants/phrase-seeds';

	// Internal links are resolved here, so the markup below can use them as-is.
	type FooterLink = { label: string; href: string; external?: boolean };

	const columns: { title: string; links: FooterLink[] }[] = [
		{
			title: 'Dialects',
			links: [
				{ label: 'Egyptian Arabic', href: resolve('/egyptian-arabic') },
				{ label: 'Levantine Arabic', href: resolve('/levantine') },
				{ label: 'Moroccan Darija', href: resolve('/darija') },
				{ label: 'Iraqi Arabic', href: resolve('/iraqi') },
				{ label: 'Gulf Arabic', href: resolve('/khaleeji') },
				{ label: 'Saudi Arabic', href: resolve('/saudi') },
				{ label: 'Modern Standard Arabic', href: resolve('/fusha') },
				{ label: 'Egyptian vs Levantine', href: resolve('/egyptian-arabic-vs-levantine') },
				{ label: 'All dialects', href: resolve('/arabic-dialects') }
			]
		},
		{
			title: 'Learn',
			links: [
				{ label: 'Arabic course', href: resolve('/lessons') },
				{ label: 'AI Tutor', href: resolve('/tutor') },
				...(GUIDED_OPEN ? [{ label: 'Speak Arabic with AI', href: resolve('/speak-arabic-with-ai') }] : []),
				{ label: 'Graded stories', href: resolve('/stories') },
				{ label: 'Arabic games', href: resolve('/learn/game') },
				{ label: 'Practice your tutor notes', href: resolve('/features/tutor-notes') },
				{ label: 'Arabic alphabet', href: resolve('/alphabet') },
				{ label: 'Arabic phrasebook', href: resolve('/how-to-say') },
				{ label: 'Guides', href: resolve('/blog') },
				{ label: 'All features', href: resolve('/features') },
				{ label: 'Compare Arabic apps', href: resolve('/compare') },
				{ label: 'Pricing', href: resolve('/pricing') }
			]
		},
		{
			title: 'Phrases',
			links: [
				...POPULAR_PHRASES.slice(0, 6).map((p) => ({
					label: `"${p.english[0].toUpperCase()}${p.english.slice(1)}" in Arabic`,
					href: resolve('/how-to-say/[slug]', { slug: p.slug })
				})),
				{ label: 'All phrases', href: resolve('/how-to-say') }
			]
		},
		{
			title: 'Free tools',
			links: [
				{ label: 'Arabic keyboard', href: resolve('/keyboard') },
				{ label: 'Arabic dictionary', href: resolve('/dictionary') },
				{ label: 'Arabic grammar', href: resolve('/grammar') },
				{ label: 'Verb conjugations', href: resolve('/conjugations') },
				{ label: 'Anki decks', href: resolve('/anki-decks') },
				{ label: 'Demo videos', href: resolve('/demo') },
				{ label: 'Videos', href: resolve('/videos') },
				{ label: 'Learn Arabic with songs', href: resolve('/songs') }
			]
		},
		{
			title: 'Company',
			links: [
				{ label: 'About', href: resolve('/about') },
				{ label: 'FAQ', href: resolve('/faq') },
				{ label: 'Support', href: resolve('/support') },
				{ label: 'Testimonials', href: resolve('/testimonials') },
				{ label: 'Find a tutor', href: resolve('/tutors') },
				{ label: 'For tutors', href: resolve('/for-tutors') },
				{ label: 'Mobile app', href: resolve('/mobile-app') },
				{
					label: 'Source code',
					href: 'https://github.com/selmetwa/parallel-arabic',
					external: true
				},
				{ label: 'Privacy policy', href: resolve('/privacy') },
				{
					label: 'Terms of use',
					href: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
					external: true
				}
			]
		}
	];

	const year = new Date().getFullYear();
</script>

<footer class="site-footer relative z-0 mt-auto w-full">
	<div class="mx-auto max-w-7xl px-6 pb-10 pt-16">
		<div class="grid gap-12 lg:grid-cols-[1.3fr_repeat(5,1fr)] lg:gap-8">
			<!-- Brand -->
			<div class="max-w-sm">
				<a href={resolve('/')} class="inline-flex items-center gap-3">
					<img
						src="/icons/icon-trans.png"
						alt=""
						width="40"
						height="40"
						loading="lazy"
						class="h-10 w-10 object-contain"
					/>
					<span class="text-2xl font-semibold tracking-tight text-white">Parallel Arabic</span>
				</a>
				<p class="tagline mt-5 leading-relaxed">
					Learn the Arabic people actually speak. Used by learners in 70+ countries.
				</p>

				<div class="mt-6">
					<AppStoreBadge
						campaign="site-footer"
						className="rounded-xl !bg-white px-4 py-2 !text-black hover:!bg-white/90"
					/>
				</div>

				<div class="mt-6 flex items-center gap-3">
					<a
						href="https://www.instagram.com/parallel_arabic/"
						target="_blank"
						rel="noopener"
						class="social"
						aria-label="Instagram"
					>
						<svg
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<rect x="3" y="3" width="18" height="18" rx="5" />
							<circle cx="12" cy="12" r="4" />
							<circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
						</svg>
					</a>
					<a
						href="https://www.youtube.com/@parallel_arabic"
						target="_blank"
						rel="noopener"
						class="social"
						aria-label="YouTube"
					>
						<svg
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<rect x="2" y="5" width="20" height="14" rx="4" />
							<path d="M10 9l5 3-5 3z" fill="currentColor" />
						</svg>
					</a>
				</div>
			</div>

			<!-- Link columns: two across on phones, three on tablets, five on desktop -->
			<div class="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:contents">
				{#each columns as column (column.title)}
					<nav aria-label={column.title}>
						<h2 class="col-title">{column.title}</h2>
						<ul class="mt-5 space-y-3">
							{#each column.links as link (link.href)}
								<li>
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved in `columns` -->
									<a
										href={link.href}
										class="col-link"
										target={link.external ? '_blank' : undefined}
										rel={link.external ? 'noopener' : undefined}>{link.label}</a
									>
								</li>
							{/each}
						</ul>
					</nav>
				{/each}
			</div>
		</div>

		<div
			class="bottom mt-14 flex flex-col items-center justify-between gap-3 pt-6 text-sm sm:flex-row"
		>
			<p>© {year} Parallel Arabic</p>
			<!-- A div, not a p: Tooltip renders a div, which a p can't hold, so the browser split the line apart. -->
			<div>
				Made with <Tooltip text="Love">
					<span class="inline-block cursor-help">حُبّ</span>
				</Tooltip> by
				<a
					href="https://arabic-for-nerds.com/interviews/9273-roots/interview-sherif-elmetwally/"
					target="_blank"
					class="font-medium text-white hover:underline">Sherif Elmetwally</a
				>
				· <a href={resolve('/sitemap.xml')} class="hover:text-white">Sitemap</a>
			</div>
		</div>
	</div>
</footer>

<style>
	/* Dark in every theme, like the closing band on the landing page. */
	.site-footer {
		background: hsl(200 45% 11%);
		color: rgb(255 255 255 / 0.72);
	}
	.tagline {
		color: rgb(255 255 255 / 0.72);
	}
	.col-title {
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #fff;
	}
	.col-link {
		color: rgb(255 255 255 / 0.68);
		transition: color 0.15s ease;
	}
	.col-link:hover {
		color: #fff;
	}
	.social {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.2);
		color: rgb(255 255 255 / 0.8);
		transition:
			background-color 0.15s ease,
			color 0.15s ease;
	}
	.social:hover {
		background: rgb(255 255 255 / 0.1);
		color: #fff;
	}
	.bottom {
		border-top: 1px solid rgb(255 255 255 / 0.12);
		color: rgb(255 255 255 / 0.55);
	}
	a:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}
</style>
