import { dev } from '$app/environment';
import { error, fail } from '@sveltejs/kit';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Actions, PageServerLoad } from './$types';
import { SONGS, getSong } from '$lib/data/songs';
import { startsAreValid, timingsFromStarts } from '$lib/data/songs/timing';

// Tap-to-sync tool for song timings. Dev only: it writes into the repo.

export const load: PageServerLoad = async () => {
	if (!dev) error(404, 'Not found');
	return {
		songs: SONGS.map((s) => ({
			dialect: s.dialect,
			slug: s.slug,
			youtubeId: s.youtubeId,
			title: s.title.english,
			artist: s.artist.english,
			lines: s.lines.map((l) => ({ arabic: l.arabic, start: Number(l.start) }))
		}))
	};
};

export const actions: Actions = {
	save: async ({ request }) => {
		if (!dev) error(404, 'Not found');
		const form = await request.formData();
		const dialect = String(form.get('dialect'));
		const slug = String(form.get('slug'));
		const song = getSong(dialect, slug);
		if (!song) return fail(400, { message: 'Unknown song.' });

		let starts: unknown;
		try {
			starts = JSON.parse(String(form.get('starts')));
		} catch {
			return fail(400, { message: 'Bad timings.' });
		}
		if (!Array.isArray(starts) || starts.length !== song.lines.length || !startsAreValid(starts)) {
			return fail(400, { message: 'Every line needs a time, in order, before saving.' });
		}

		// dialect and slug matched a real song above, so this path is one of ours.
		const file = join(process.cwd(), 'src/lib/data/songs', dialect, `${slug}.json`);
		const json = JSON.parse(await readFile(file, 'utf8'));
		const timings = timingsFromStarts(starts);
		json.lines = json.lines.map((line: object, i: number) => ({ ...line, ...timings[i] }));
		await writeFile(file, JSON.stringify(json, null, '\t') + '\n');
		return { saved: `${song.title.english}: ${starts.length} lines saved.` };
	}
};
