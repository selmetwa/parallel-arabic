import { describe, expect, it } from 'vitest';
import { groupNoteLessons, noteGroupTitle, noteProgress, type NoteLesson } from './tutor-notes-list';

const lesson = (o: Partial<NoteLesson> & { id: string }): NoteLesson => ({
	title: o.id,
	status: 'ready',
	step_count: 20,
	last_step: 0,
	completed_at: null,
	created_at: 0,
	parts: null,
	...o
});

describe('noteProgress', () => {
	it('is in progress once a step past the first is saved', () => {
		expect(noteProgress(lesson({ id: 'a', last_step: 4 }))).toEqual({ kind: 'in_progress', step: 5, total: 20 });
	});
	it('is done when finished and not reopened', () => {
		expect(noteProgress(lesson({ id: 'a', completed_at: 1 }))).toEqual({ kind: 'done' });
	});
	it('reads a reopened finished lesson as in progress', () => {
		expect(noteProgress(lesson({ id: 'a', completed_at: 1, last_step: 2 }))?.kind).toBe('in_progress');
	});
	it('is nothing for an unstarted or unbuilt lesson', () => {
		expect(noteProgress(lesson({ id: 'a' }))).toBeNull();
		expect(noteProgress(lesson({ id: 'a', status: 'extracted', last_step: 3 }))).toBeNull();
	});
});

describe('noteGroupTitle', () => {
	it('drops the part suffix', () => {
		expect(noteGroupTitle('Food words (2 of 3)')).toBe('Food words');
		expect(noteGroupTitle('Food words')).toBe('Food words');
	});
});

describe('groupNoteLessons', () => {
	it('groups a split note in part order where it first appears', () => {
		const parts = ['p1', 'p2', 'p3'];
		const list = [
			lesson({ id: 'new' }),
			lesson({ id: 'p1', title: 'Food (1 of 3)', parts }),
			lesson({ id: 'p2', title: 'Food (2 of 3)', parts }),
			lesson({ id: 'p3', title: 'Food (3 of 3)', parts }),
			lesson({ id: 'old' })
		];
		const entries = groupNoteLessons([list[0], list[3], list[1], list[2], list[4]]);
		expect(entries.map((e) => (e.kind === 'single' ? e.lesson.id : e.title))).toEqual(['new', 'Food', 'old']);
		const group = entries[1];
		expect(group.kind === 'group' && group.lessons.map((l) => l.id)).toEqual(['p1', 'p2', 'p3']);
	});
	it('keeps a note as a single row when only one of its parts is listed', () => {
		const entries = groupNoteLessons([lesson({ id: 'p1', parts: ['p1', 'gone'] })]);
		expect(entries[0].kind).toBe('single');
	});
});
