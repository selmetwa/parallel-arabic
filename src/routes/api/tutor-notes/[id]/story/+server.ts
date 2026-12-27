import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabase } from '$lib/supabaseClient';
import { requireSubscriber } from '$lib/server/tutor-notes/auth';
import { getTutorLesson, updateTutorPractice } from '$lib/server/tutor-notes/store';
import { generateClassStory } from '$lib/server/classroom/story';
import { missedOften, wordKey, wordStats } from '$lib/classroom/metrics';
import { noteWords, type NoteStory } from '$lib/helpers/tutor-notes-practice';

/** Writes a new short story from these notes and keeps it on the note (replacing the last one). */
export const POST: RequestHandler = async ({ params, locals }) => {
	const auth = await requireSubscriber(locals);
	if ('error' in auth) return auth.error;
	const row = await getTutorLesson(params.id, auth.userId);
	if (!row || row.classroom_student_id) return json({ error: 'Not found' }, { status: 404 });

	const words = noteWords(row.extraction.items, row.selection);
	if (words.length < 3) return json({ error: 'A story needs at least 3 words from your notes.' }, { status: 400 });
	const concepts = row.extraction.items.filter(
		(item, i) => item.kind === 'concept' && (!row.selection || row.selection.includes(i))
	);

	// Words they keep missing are offered to the writer first.
	const stats = wordStats([{ ...row, session_date: null }], row.extraction.practice?.results ?? []);
	const missed = new Set(stats.filter(missedOften).map((s) => wordKey(s.item.arabic)));
	const { data: profile } = await supabase.from('user').select('proficiency_level').eq('id', auth.userId).maybeSingle();

	try {
		const generated = await generateClassStory({
			dialect: row.dialect,
			words,
			concepts,
			level: profile?.proficiency_level ?? null,
			missed
		});
		const story: NoteStory = {
			title: generated.title,
			sentences: generated.sentences,
			questions: generated.questions,
			createdAt: Date.now()
		};
		await updateTutorPractice(row.id, auth.userId, (p) => ({ ...p, story }));
		return json({ story, wordsUsed: generated.wordsUsed });
	} catch (e) {
		console.error('[tutor-notes] story failed:', e);
		return json({ error: e instanceof Error ? e.message : 'Writing the story failed. Try again.' }, { status: 500 });
	}
};
