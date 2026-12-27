/**
 * A story from tutor notes, saved as an ordinary generated story so it opens
 * in the app's story reader (tap a word for its meaning, save words, audio,
 * the quiz) and sits with the learner's other stories.
 */
import { v4 as uuidv4 } from 'uuid';
import { waitUntil } from '@vercel/functions';
import { supabase } from '$lib/supabaseClient';
import { uploadStoryToStorage } from '$lib/helpers/storage-helpers';
import { generateStoryAudio } from '$lib/server/audio-generation';
import { invalidateStoryCaches } from '$lib/server/redis';
import type { ExtractedItem } from '$lib/schemas/tutor-notes-schema';
import type { GeneratedStory } from '$lib/server/classroom/story';
import { toReaderStory } from '$lib/helpers/tutor-notes-practice';

/** Saves it like any generated story and returns its id. The audio is made after the response. */
export async function saveNoteStory(
	userId: string,
	dialect: string,
	level: string | null,
	noteTitle: string,
	story: GeneratedStory,
	words: ExtractedItem[]
): Promise<string> {
	const id = uuidv4();
	const upload = await uploadStoryToStorage(id, toReaderStory(story, noteTitle, words));
	if (!upload.success) throw new Error(`Saving the story failed: ${upload.error}`);

	const { error } = await supabase.from('generated_story').insert({
		id,
		user_id: userId,
		title: story.title,
		description: `From your notes: ${noteTitle}`,
		difficulty: (level ?? 'a2').toLowerCase(),
		story_body: upload.fileKey!,
		dialect,
		created_at: new Date().toISOString()
	});
	if (error) throw new Error(`Saving the story failed: ${error.message}`);

	await invalidateStoryCaches(id, dialect).catch(() => {});
	waitUntil(
		generateStoryAudio(id, dialect)
			.then((r) => {
				if (!r.success) console.warn('[tutor-notes] story audio failed:', r.error);
			})
			.catch((e) => console.warn('[tutor-notes] story audio failed:', e))
	);
	return id;
}
