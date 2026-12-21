/**
 * Tutor-notes lessons play offline, so the step to reopen at is kept on the device until
 * the server has it. Each step is written here before it's sent and cleared once the send
 * succeeds; anything still here is sent again on the next visit to /notes or when the
 * browser comes back online. Only the latest step per lesson matters, so one entry each.
 */
import type { NoteLesson } from './tutor-notes-list';

export interface PendingProgress {
	step: number;
	/** Finished while this was unsent. Stays set until the server has it. */
	completed: boolean;
	at: number;
}

type Pending = Record<string, PendingProgress>;

const key = (userId: string) => `pa-note-progress:${userId}`;

function read(userId: string): Pending {
	try {
		return JSON.parse(localStorage.getItem(key(userId)) ?? '{}') ?? {};
	} catch {
		return {};
	}
}

function write(userId: string, pending: Pending) {
	try {
		if (Object.keys(pending).length) localStorage.setItem(key(userId), JSON.stringify(pending));
		else localStorage.removeItem(key(userId));
	} catch {
		// Storage blocked: progress is only sent live, as before.
	}
}

/** The newest step replaces the last; a finish not yet sent is kept. */
export function mergePending(prev: PendingProgress | undefined, step: number, completed: boolean, at: number): PendingProgress {
	return { step, completed: completed || !!prev?.completed, at };
}

/** A lesson row from the server with this device's unsent progress on top. */
export function withPending<T extends NoteLesson>(lesson: T, pending: PendingProgress | undefined): T {
	if (!pending) return lesson;
	return { ...lesson, last_step: pending.step, completed_at: pending.completed ? (lesson.completed_at ?? pending.at) : lesson.completed_at };
}

export function pendingProgress(userId: string): Pending {
	return typeof localStorage === 'undefined' ? {} : read(userId);
}

async function send(noteId: string, entry: PendingProgress): Promise<boolean> {
	try {
		const res = await fetch(`/api/tutor-notes/${noteId}/progress`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(entry.completed ? { step: entry.step, completed: true } : { step: entry.step }),
			keepalive: true
		});
		// 4xx (lesson deleted, bad step) won't succeed on a retry either.
		return res.ok || (res.status >= 400 && res.status < 500);
	} catch {
		return false;
	}
}

/** Clears the entry if nothing newer was saved while it was being sent. */
function clearIfUnchanged(userId: string, noteId: string, entry: PendingProgress) {
	const pending = read(userId);
	if (pending[noteId]?.at !== entry.at) return;
	delete pending[noteId];
	write(userId, pending);
}

/** Saves a step on the device, then sends it. Resolves once the send is done or has failed. */
export async function saveNoteProgress(userId: string, noteId: string, step: number, completed = false) {
	const pending = read(userId);
	// `at` tells saves apart (see clearIfUnchanged), so two in the same millisecond still differ.
	const entry = mergePending(pending[noteId], step, completed, Math.max(Date.now(), (pending[noteId]?.at ?? 0) + 1));
	pending[noteId] = entry;
	write(userId, pending);
	if (await send(noteId, entry)) clearIfUnchanged(userId, noteId, entry);
}

let flushing: Promise<boolean> | null = null;

/** Sends everything still unsent. Resolves true if anything was delivered. */
export function flushNoteProgress(userId: string): Promise<boolean> {
	if (!flushing) {
		flushing = (async () => {
			let delivered = false;
			for (const [noteId, entry] of Object.entries(pendingProgress(userId))) {
				if (!(await send(noteId, entry))) break;
				clearIfUnchanged(userId, noteId, entry);
				delivered = true;
			}
			return delivered;
		})().finally(() => (flushing = null));
	}
	return flushing;
}
