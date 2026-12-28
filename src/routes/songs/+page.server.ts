import type { PageServerLoad } from './$types';
import { SONGS, songDialectName, songHref, songThumbnail } from '$lib/data/songs';

const BASE_URL = 'https://www.parallel-arabic.com';

export const load: PageServerLoad = async () => {
	// The hub only needs the cards, not every song's lyrics.
	const songs = SONGS.map((s) => ({
		slug: s.slug,
		href: songHref(s),
		thumbnail: songThumbnail(s),
		dialect: s.dialect,
		sections: [s.dialect, ...(s.alsoIn ?? [])],
		title: s.title,
		artist: s.artist,
		about: s.about,
		lineCount: s.lines.length
	}));
	const dialects = [...new Set(songs.flatMap((s) => s.sections))].map((key) => ({
		key,
		name: songDialectName(key),
		songs: songs.filter((s) => s.sections.includes(key))
	}));

	return {
		dialects,
		seo: {
			title: 'Arabic Songs with Lyrics & English Translation | Parallel Arabic',
			description:
				'Arabic songs with synced lyrics, transliteration and English translation, karaoke style. Egyptian, Levantine and Darija hits by Amr Diab, Saint Levant, Rachid Taha and more. Tap any word for its meaning.',
			url: `${BASE_URL}/songs`
		},
		structuredData: {
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			name: 'Learn Arabic through songs',
			itemListElement: songs.map((s, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				url: `${BASE_URL}${s.href}`,
				name: `${s.title.english} - ${s.artist.english}`
			}))
		}
	};
};
