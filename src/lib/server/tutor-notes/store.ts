/** tutor_lesson table access. Every read is scoped to the owner. */
import { supabase } from '$lib/supabaseClient';
import type { TutorExtraction, TutorLessonStatus } from '$lib/schemas/tutor-notes-schema';
import type { NotePractice } from '$lib/helpers/tutor-notes-practice';

export interface TutorLessonRow {
	id: string;
	/** Null for a class session uploaded before the student joined. */
	user_id: string | null;
	title: string;
	dialect: string;
	source_text: string;
	extraction: TutorExtraction;
	selection: number[] | null;
	status: TutorLessonStatus;
	error: string | null;
	storage_path: string | null;
	word_count: number | null;
	step_count: number | null;
	build_started_at: number | null;
	/** 0-based step to reopen the lesson at. */
	last_step: number;
	/** When the learner last finished the lesson (ms), or null. */
	completed_at: number | null;
	created_at: number;
	/** Set on class sessions from Classroom; solo notes have none. */
	classroom_student_id?: string | null;
}

/** What the list page needs; leaves out the notes and extraction. */
export type TutorLessonSummary = Pick<
	TutorLessonRow,
	'id' | 'title' | 'dialect' | 'status' | 'selection' | 'word_count' | 'step_count' | 'last_step' | 'completed_at' | 'created_at'
> & {
	/** Every lesson's id when the note was split into several, in order. */
	parts: string[] | null;
	/** Null is comprehensive. */
	mode: TutorExtraction['mode'] | null;
};

export async function insertTutorLesson(
	row: Omit<TutorLessonRow, 'selection' | 'error' | 'storage_path' | 'word_count' | 'step_count' | 'build_started_at' | 'last_step' | 'completed_at'> &
		Partial<Pick<TutorLessonRow, 'build_started_at'>>
) {
	const { error } = await supabase.from('tutor_lesson').insert(row);
	if (error) throw new Error(`Failed to save tutor notes: ${error.message}`);
}

export async function getTutorLesson(id: string, userId: string): Promise<TutorLessonRow | null> {
	const { data } = await supabase.from('tutor_lesson').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
	return (data as TutorLessonRow | null) ?? null;
}

export async function listTutorLessons(userId: string): Promise<TutorLessonSummary[]> {
	const { data, error } = await supabase
		.from('tutor_lesson')
		.select('id, title, dialect, status, selection, word_count, step_count, last_step, completed_at, created_at, parts:extraction->parts, mode:extraction->>mode')
		.eq('user_id', userId)
		// Class sessions are listed under "My classes" instead.
		.is('classroom_student_id', null)
		.order('created_at', { ascending: false });
	if (error) console.error('[tutor-notes] list failed:', error);
	return (data as TutorLessonSummary[] | null) ?? [];
}

/** The lessons a note was split into, in order. */
export async function listTutorLessonParts(ids: string[], userId: string) {
	const { data } = await supabase.from('tutor_lesson').select('id, title, status').in('id', ids).eq('user_id', userId);
	const rows = (data as Pick<TutorLessonRow, 'id' | 'title' | 'status'>[] | null) ?? [];
	return ids.flatMap((id) => rows.filter((r) => r.id === id));
}

export async function updateTutorLesson(id: string, userId: string, patch: Partial<TutorLessonRow>) {
	const { error } = await supabase.from('tutor_lesson').update(patch).eq('id', id).eq('user_id', userId);
	if (error) throw new Error(`Failed to update tutor notes: ${error.message}`);
}

export async function deleteTutorLessonRow(id: string, userId: string) {
	await supabase.from('tutor_lesson').delete().eq('id', id).eq('user_id', userId);
}

/** A build or extraction that hasn't finished in this long has died (functions stop at 300 s). */
export const BUILD_TIMEOUT_MS = 6 * 60 * 1000;

/** A solo note's words and practice, for the all-words page and games over every note. */
export type TutorNoteWords = Pick<TutorLessonRow, 'id' | 'title' | 'dialect' | 'selection' | 'extraction' | 'created_at'>;

export async function listTutorNoteWords(userId: string): Promise<TutorNoteWords[]> {
	const { data, error } = await supabase
		.from('tutor_lesson')
		.select('id, title, dialect, selection, extraction, created_at')
		.eq('user_id', userId)
		.is('classroom_student_id', null)
		.neq('status', 'extracting')
		.order('created_at', { ascending: false });
	if (error) console.error('[tutor-notes] words list failed:', error);
	return (data as TutorNoteWords[] | null) ?? [];
}

/**
 * Changes a note's practice (story, scores) from the latest row, so a build
 * that wrote the extraction meanwhile isn't undone.
 */
export async function updateTutorPractice(
	id: string,
	userId: string,
	change: (practice: NotePractice | undefined) => NotePractice
): Promise<NotePractice | null> {
	const row = await getTutorLesson(id, userId);
	if (!row) return null;
	const practice = change(row.extraction.practice);
	await updateTutorLesson(id, userId, { extraction: { ...row.extraction, practice } });
	return practice;
}
