import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushNoteProgress, mergePending, pendingProgress, saveNoteProgress, withPending } from './tutor-notes-progress';
import type { NoteLesson } from './tutor-notes-list';

const lesson: NoteLesson = { id: 'n1', title: 't', status: 'ready', step_count: 20, last_step: 2, completed_at: null, created_at: 0, parts: null };

describe('mergePending', () => {
	it('keeps an unsent finish when a later step is saved', () => {
		expect(mergePending({ step: 0, completed: true, at: 1 }, 3, false, 2)).toEqual({ step: 3, completed: true, at: 2 });
	});
});

describe('withPending', () => {
	it('shows the unsent step and finish', () => {
		expect(withPending(lesson, { step: 0, completed: true, at: 5 })).toMatchObject({ last_step: 0, completed_at: 5 });
		expect(withPending(lesson, { step: 9, completed: false, at: 5 })).toMatchObject({ last_step: 9, completed_at: null });
		expect(withPending(lesson, undefined)).toBe(lesson);
	});
});

describe('saving and flushing', () => {
	const store = new Map<string, string>();
	beforeEach(() => {
		store.clear();
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => store.set(k, v),
			removeItem: (k: string) => store.delete(k)
		});
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('keeps steps saved offline and sends the latest once online', async () => {
		const fetch = vi.fn().mockRejectedValue(new TypeError('offline'));
		vi.stubGlobal('fetch', fetch);
		await saveNoteProgress('u', 'n1', 4);
		await saveNoteProgress('u', 'n1', 0, true);
		await saveNoteProgress('u', 'n1', 2);
		expect(pendingProgress('u').n1).toMatchObject({ step: 2, completed: true });

		fetch.mockResolvedValue(new Response('{}', { status: 200 }));
		expect(await flushNoteProgress('u')).toBe(true);
		expect(JSON.parse(fetch.mock.calls.at(-1)![1].body)).toEqual({ step: 2, completed: true });
		expect(pendingProgress('u')).toEqual({});
		expect(await flushNoteProgress('u')).toBe(false);
	});

	it('clears a step once the server has it', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
		await saveNoteProgress('u', 'n1', 4);
		expect(pendingProgress('u')).toEqual({});
	});

	it('keeps a step the server failed to save', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));
		await saveNoteProgress('u', 'n1', 4);
		expect(pendingProgress('u').n1.step).toBe(4);
	});
});
