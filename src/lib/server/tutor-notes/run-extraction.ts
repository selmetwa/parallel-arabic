/**
 * The extraction job: runs after the upload response has gone out (see waitUntil in
 * the routes) and leaves the tutor_lesson row 'extracted' or 'failed' for the page to poll.
 */
import { ZodError } from 'zod';
import { buildAi } from '$lib/server/lesson-v2-generation';
import type { VarietyInfo } from '$lib/constants/varieties';
import { GeminiApiError } from '$lib/utils/gemini-api-retry';
import { extractNotes } from './extract';
import { lessonTitle } from './prepare';
import { updateTutorLesson } from './store';

export type Stage = 'reading' | 'extracting' | 'saving';

/** A message the learner can act on for each way reading or extracting notes can fail. */
export function describeFailure(e: unknown, stage: Stage, isFile = false): { error: string; status: number } {
	const detail = e instanceof Error ? e.message : String(e);
	if (e instanceof GeminiApiError && e.statusCode === 429) {
		return { error: 'Too many requests right now. Wait a minute and try again.', status: 429 };
	}
	if (e instanceof GeminiApiError && e.isRetryable) {
		return { error: 'The service that reads your notes is busy. Try again in a minute.', status: 503 };
	}
	if (e instanceof GeminiApiError) {
		return {
			error: `We couldn't process those notes (error ${e.statusCode ?? 'unknown'}). Try again, or paste a shorter part.`,
			status: 502
		};
	}
	if (stage === 'saving') return { error: "We read your notes but couldn't save them. Try again.", status: 500 };
	if (stage === 'reading' && isFile) {
		return { error: "We couldn't open that file. Re-save it as .docx or PDF, or paste the text instead.", status: 400 };
	}
	if (
		e instanceof ZodError ||
		e instanceof SyntaxError ||
		detail === 'Empty response from Gemini' ||
		detail.startsWith('Failed to parse JSON')
	) {
		return {
			error: 'Reading your notes came back incomplete. Try again, or split them into smaller parts.',
			status: 502
		};
	}
	return { error: `Something went wrong ${stage} your notes. Try again.`, status: 500 };
}

/**
 * Extracts words and concepts from saved notes and records the result on the row. Never throws.
 * `keepTitle`: the learner named the notes, so the title made from the words isn't used.
 */
export async function runExtraction(
	id: string,
	userId: string,
	notes: string,
	dialect: string,
	variety?: VarietyInfo,
	keepTitle = false
): Promise<void> {
	let stage: Stage = 'extracting';
	try {
		const extraction = await extractNotes(buildAi(), notes, dialect, variety);
		stage = 'saving';
		if (!extraction.items.some((i) => i.kind === 'vocab')) {
			await updateTutorLesson(id, userId, {
				status: 'failed',
				error: "We couldn't find any vocabulary in those notes."
			});
			return;
		}
		await updateTutorLesson(id, userId, {
			...(keepTitle ? {} : { title: lessonTitle(extraction.items) }),
			extraction,
			status: 'extracted',
			error: null
		});
	} catch (e) {
		console.error(`[tutor-notes] extraction job failed while ${stage}:`, e);
		await updateTutorLesson(id, userId, { status: 'failed', error: describeFailure(e, stage).error }).catch(
			(err) => console.error('[tutor-notes] could not record the failure:', err)
		);
	}
}
