import type { Dialect } from '$lib/types';

/** A video (or song) as SyncedTranscriptPlayer plays it. */
export interface SyncedLine {
	start: string;
	dur: string;
	arabic: { text: string };
	english: { text: string };
	transliteration: { text: string };
	wordAlignments?: { arabic: string; english: string; transliteration: string }[];
}

export interface SyncedVideo {
	title: { arabic: string; english: string };
	description?: { arabic?: string; english?: string };
	url: string;
	dialect: Dialect;
	dialect_name: string;
	lines: SyncedLine[];
}
