<script lang="ts">
	import { resolve } from '$app/paths';

	let { data } = $props();

	let selected = $state('all');
	// A song listed under two dialects still counts once in "All".
	const filters = $derived([
		{
			key: 'all',
			name: 'All dialects',
			count: new Set(data.dialects.flatMap((d) => d.songs.map((s) => s.href))).size
		},
		...data.dialects.map((d) => ({ key: d.key, name: d.name, count: d.songs.length }))
	]);
	const shown = $derived(
		selected === 'all' ? data.dialects : data.dialects.filter((d) => d.key === selected)
	);
</script>

<section class="min-h-screen bg-tile-200">
	<header class="py-12 sm:py-16 border-b border-tile-600">
		<div class="max-w-7xl mx-auto px-3 sm:px-8">
			<div class="text-left max-w-3xl">
				<h1 class="text-3xl sm:text-4xl text-text-300 font-bold mb-2 tracking-tight">
					Arabic Songs with Lyrics & English Translation
				</h1>
				<p class="text-text-200 text-lg sm:text-xl leading-snug">
					Sing along with the Arabic, follow the transliteration and read the English, line by line as
					the song plays. Tap any word to see what it means.
				</p>
			</div>
			<div class="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by dialect">
				{#each filters as filter (filter.key)}
					<button
						type="button"
						aria-pressed={selected === filter.key}
						onclick={() => (selected = filter.key)}
						class="rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition-colors {selected ===
						filter.key
							? 'border-text-300 bg-text-300 text-tile-200'
							: 'border-tile-600 bg-tile-400 text-text-300 hover:border-tile-500'}"
					>
						{filter.name} <span class="opacity-70">{filter.count}</span>
					</button>
				{/each}
			</div>
		</div>
	</header>

	{#each shown as dialect (dialect.key)}
		<section class="py-12 sm:py-16">
			<div class="max-w-7xl mx-auto px-3 sm:px-8">
				<h2 class="text-2xl sm:text-3xl font-bold text-text-300 mb-6">{dialect.name} songs</h2>
				<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
					{#each dialect.songs as song (song.slug)}
						<a
							href={resolve('/songs/[dialect=dialect]/[slug]', { dialect: song.dialect, slug: song.slug })}
							class="group bg-tile-400 border-2 border-tile-600 rounded-lg shadow-lg overflow-hidden hover:border-tile-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
						>
							<div class="relative">
								<img
									src={song.thumbnail}
									alt="{song.title.english} by {song.artist.english}"
									class="w-full h-48 object-cover"
									loading="lazy"
								/>
							</div>
							<div class="p-5">
								<p class="text-2xl font-bold text-text-300 mb-1" dir="rtl" lang="ar">
									{song.title.arabic}
								</p>
								<h3 class="text-lg font-bold text-text-300">
									{song.title.english}
									<span class="font-normal text-text-200">· {song.title.meaning}</span>
								</h3>
								<p class="text-sm text-text-200 mb-3">{song.artist.english}</p>
								<p class="text-sm text-text-200 leading-relaxed mb-4">{song.about}</p>
								<div class="flex items-center justify-between text-xs text-text-200">
									<span>{song.lineCount} synced lines</span>
									<span class="font-semibold text-tile-700 group-hover:text-text-300 transition-colors">
										Listen & learn →
									</span>
								</div>
							</div>
						</a>
					{/each}
				</div>
			</div>
		</section>
	{/each}

	<section class="py-12 sm:py-16 border-t border-tile-600">
		<div class="max-w-7xl mx-auto px-3 sm:px-8">
			<h2 class="text-2xl sm:text-3xl font-bold text-text-300 mb-8">Why learn with songs?</h2>
			<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
				<div class="bg-tile-400 border-2 border-tile-600 rounded-lg p-6 shadow-lg">
					<h3 class="text-xl font-bold text-text-300 mb-3">Choruses repeat</h3>
					<p class="text-text-200 leading-relaxed">
						You hear the same lines again and again, so new words stick without flashcards.
					</p>
				</div>
				<div class="bg-tile-400 border-2 border-tile-600 rounded-lg p-6 shadow-lg">
					<h3 class="text-xl font-bold text-text-300 mb-3">Real spoken dialect</h3>
					<p class="text-text-200 leading-relaxed">
						Pop songs are sung the way people talk, not in textbook Arabic.
					</p>
				</div>
				<div class="bg-tile-400 border-2 border-tile-600 rounded-lg p-6 shadow-lg">
					<h3 class="text-xl font-bold text-text-300 mb-3">Tap to replay</h3>
					<p class="text-text-200 leading-relaxed">
						Missed a line? Tap it to jump back and hear it again.
					</p>
				</div>
			</div>
			<p class="mt-8 text-text-200">
				Want more listening practice? <a href={resolve('/videos')} class="underline text-text-300">Watch videos with
					synced transcripts</a>.
			</p>
		</div>
	</section>
</section>
