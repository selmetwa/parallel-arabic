import { describe, expect, it } from 'vitest';
import { SONGS, getSong, songHref } from './index';
import { isDialect } from '$lib/constants/dialects';

const ARABIC = /[\u0600-\u06FF]/;

describe('songs', () => {
	it('loads every song file', () => {
		expect(SONGS.length).toBeGreaterThanOrEqual(3);
	});

	it('has unique hrefs and finds each song by dialect and slug', () => {
		expect(new Set(SONGS.map(songHref)).size).toBe(SONGS.length);
		for (const s of SONGS) expect(getSong(s.dialect, s.slug)).toBe(s);
		expect(getSong('egyptian-arabic', 'nope')).toBeNull();
	});

	for (const song of SONGS) {
		describe(song.slug, () => {
			it('has valid metadata', () => {
				expect(isDialect(song.dialect)).toBe(true);
				expect(song.youtubeId).toMatch(/^[\w-]{11}$/);
				expect(song.slug).toMatch(/^[a-z0-9-]+$/);
				expect(song.vocab.length).toBeGreaterThan(0);
			});

			it('has lines in time order with Arabic, transliteration and English', () => {
				let last = -1;
				for (const line of song.lines) {
					const start = Number(line.start);
					expect(start).toBeGreaterThan(last);
					expect(Number(line.dur)).toBeGreaterThan(0);
					last = start;
					expect(line.arabic).toMatch(ARABIC);
					expect(line.transliteration).not.toMatch(ARABIC);
					expect(line.transliteration.trim()).not.toBe('');
					expect(line.english.trim()).not.toBe('');
				}
			});
		});
	}
});
