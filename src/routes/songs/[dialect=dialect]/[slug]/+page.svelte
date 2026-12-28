<script lang="ts">
	import { resolve } from '$app/paths';
	import SyncedTranscriptPlayer from '$lib/components/video/SyncedTranscriptPlayer.svelte';

	let { data } = $props();
</script>

<!-- Key on the song so moving between songs rebuilds the YouTube player. -->
{#key data.video.url}
	<SyncedTranscriptPlayer
		video={data.video}
		subtitle="{data.song.artist.english} · “{data.song.title.meaning}”"
		badges={[data.song.dialectName]}
		keyWords={data.song.vocab}
		backHref={resolve('/songs')}
		backLabel="All songs"
	>
		{#snippet after()}
			<div class="space-y-6">
				<section class="bg-tile-400 border-2 border-tile-600 rounded-lg shadow-lg p-6">
					<h2 class="text-xl font-bold text-text-300 mb-2">About this song</h2>
					<p class="text-text-200 leading-relaxed">{data.song.about}</p>
				</section>

				<!-- Answers "<song> meaning" searches directly. -->
				<section class="bg-tile-400 border-2 border-tile-600 rounded-lg shadow-lg p-6">
					<h2 class="text-xl font-bold text-text-300 mb-2">
						{data.song.title.english} meaning and translation
					</h2>
					<p class="text-text-200 leading-relaxed">
						The Arabic title <span dir="rtl" lang="ar" class="font-semibold text-text-300"
							>{data.song.title.arabic}</span
						>
						({data.song.title.transliteration}) means “{data.song.title.meaning}”. The full English translation
						is in the lyrics above, line by line.
					</p>
				</section>

				{#if data.others.length}
					<section class="bg-tile-400 border-2 border-tile-600 rounded-lg shadow-lg p-6">
						<h2 class="text-xl font-bold text-text-300 mb-4">More songs</h2>
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
							{#each data.others as other (other.slug)}
								<a
									href={resolve('/songs/[dialect=dialect]/[slug]', { dialect: other.dialect, slug: other.slug })}
									class="flex items-center gap-3 bg-tile-300 border border-tile-500 rounded-lg p-3 hover:border-tile-700 transition-colors"
								>
									<img
										src={other.thumbnail}
										alt="{other.title.english} by {other.artist.english}"
										class="w-24 h-16 object-cover rounded"
										loading="lazy"
									/>
									<span>
										<span class="block font-bold text-text-300">{other.title.english}</span>
										<span class="block text-sm text-text-200">{other.artist.english}</span>
									</span>
								</a>
							{/each}
						</div>
					</section>
				{/if}
			</div>
		{/snippet}
	</SyncedTranscriptPlayer>
{/key}
