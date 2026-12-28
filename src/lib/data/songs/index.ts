/**
 * Songs with synced lyrics (/songs). Each JSON file is one song: the timing
 * comes from the video's own captions, the transliteration and English are
 * hand-written. Add a song by dropping a file in <dialect>/<slug>.json.
 */
import { getDialectInfo } from '$lib/constants/dialects';
import type { Song } from './types';

export type { Song, SongLine, SongWord } from './types';

const files = import.meta.glob<Song>('./*/*.json', { eager: true, import: 'default' });

/** In the order they appear on the hub: beginner songs first, then by title. */
export const SONGS: Song[] = Object.values(files).sort(
	(a, b) => levelRank(a.level) - levelRank(b.level) || a.title.english.localeCompare(b.title.english)
);

function levelRank(level: Song['level']) {
	return ['Beginner', 'Intermediate', 'Advanced'].indexOf(level);
}

export function getSong(dialect: string, slug: string): Song | null {
	return SONGS.find((s) => s.dialect === dialect && s.slug === slug) ?? null;
}

export function songHref(song: Pick<Song, 'dialect' | 'slug'>) {
	return `/songs/${song.dialect}/${song.slug}`;
}

export function songThumbnail(song: Pick<Song, 'youtubeId'>) {
	return `https://img.youtube.com/vi/${song.youtubeId}/hqdefault.jpg`;
}

// Darija songs so far are Algerian, so don't label them "Moroccan Darija".
const SONG_DIALECT_NAMES: Record<string, string> = { darija: 'Darija' };
const SONG_LANGUAGE_TAGS: Record<string, string> = { 'egyptian-arabic': 'ar-EG', darija: 'ar-DZ' };

export const songDialectName = (dialect: string) =>
	SONG_DIALECT_NAMES[dialect] ?? getDialectInfo(dialect)?.name ?? dialect;
export const songLanguageTag = (dialect: string) => SONG_LANGUAGE_TAGS[dialect] ?? 'ar';
