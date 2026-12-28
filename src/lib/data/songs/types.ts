export interface SongLine {
	start: string;
	dur: string;
	arabic: string;
	transliteration: string;
	english: string;
}

export interface SongWord {
	arabic: string;
	transliteration: string;
	english: string;
}

export interface Song {
	slug: string;
	youtubeId: string;
	dialect: string;
	/** Other hub sections that also list this song (its page stays under `dialect`). */
	alsoIn?: string[];
	title: { arabic: string; english: string; transliteration: string; meaning: string };
	artist: { arabic: string; english: string };
	level: 'Beginner' | 'Intermediate' | 'Advanced';
	about: string;
	vocab: SongWord[];
	lines: SongLine[];
}
