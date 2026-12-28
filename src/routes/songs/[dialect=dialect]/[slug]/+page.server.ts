import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { SONGS, getSong, songDialectName, songHref, songLanguageTag, songThumbnail } from '$lib/data/songs';
import type { SyncedVideo } from '$lib/components/video/types';
import type { Dialect } from '$lib/types';

const BASE_URL = 'https://www.parallel-arabic.com';

export const load: PageServerLoad = async ({ params }) => {
	const song = getSong(params.dialect, params.slug);
	if (!song) error(404, 'Song not found');

	const dialectName = songDialectName(song.dialect);
	const url = `${BASE_URL}${songHref(song)}`;

	const video: SyncedVideo = {
		title: { arabic: song.title.arabic, english: song.title.english },
		url: `https://www.youtube.com/watch?v=${song.youtubeId}`,
		dialect: song.dialect as Dialect,
		dialect_name: dialectName,
		lines: song.lines.map((l) => ({
			start: l.start,
			dur: l.dur,
			arabic: { text: l.arabic },
			english: { text: l.english },
			transliteration: { text: l.transliteration }
		}))
	};

	const others = SONGS.filter((s) => s !== song).map((s) => ({
		dialect: s.dialect,
		slug: s.slug,
		thumbnail: songThumbnail(s),
		title: s.title,
		artist: s.artist
	}));

	return {
		song: {
			title: song.title,
			artist: song.artist,
			about: song.about,
			vocab: song.vocab,
			dialectName
		},
		video,
		others,
		seo: {
			title: `${song.title.english} Lyrics, Meaning & English Translation (${song.title.arabic}) - ${song.artist.english}`,
			description: `${song.title.english} by ${song.artist.english}: the Arabic title ${song.title.arabic} means “${song.title.meaning}”. Synced ${dialectName} lyrics with transliteration and English translation, line by line.`,
			image: `https://img.youtube.com/vi/${song.youtubeId}/maxresdefault.jpg`,
			url
		},
		structuredData: {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'MusicRecording',
					name: song.title.english,
					alternateName: song.title.arabic,
					byArtist: { '@type': 'Person', name: song.artist.english },
					inLanguage: songLanguageTag(song.dialect),
					url
				},
				{
					'@type': 'BreadcrumbList',
					itemListElement: [
						{ '@type': 'ListItem', position: 1, name: 'Songs', item: `${BASE_URL}/songs` },
						{ '@type': 'ListItem', position: 2, name: song.title.english, item: url }
					]
				}
			]
		}
	};
};
