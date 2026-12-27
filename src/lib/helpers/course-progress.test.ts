import { describe, expect, it } from 'vitest';
import type { CurriculumV2Module } from '$lib/data/curriculum-v2';
import { canOpenLesson, courseProgress, type CourseInput } from './course-progress';

const topic = (id: string) => ({ id, title: `T ${id}`, description: '' });
const modules: CurriculumV2Module[] = [
	{ id: 'a1', title: 'A1 — Beginner', level: 'A1', objectives: [], topics: ['a1-u01', 'a1-u02', 'a1-u03'].map(topic) },
	{ id: 'a2', title: 'A2 — Lower Intermediate', level: 'A2', objectives: [], topics: ['a2-u01', 'a2-u02'].map(topic) }
];

const base: CourseInput = {
	dialect: 'levantine',
	modules,
	completed: new Set(),
	isSubscribed: true,
	proficiencyLevel: 'A1',
	prefix: ''
};

describe('courseProgress', () => {
	it('starts a new learner on the first lesson', () => {
		const p = courseProgress(base);
		expect(p.next).toEqual({ id: 'a1-u01', title: 'T a1-u01', href: '/lessons/structured/levantine?lessonId=a1-u01' });
		expect(p).toMatchObject({ totalLessons: 5, completedLessons: 0, pct: 0, finished: false, locked: false });
		expect(p.level).toMatchObject({ code: 'A1', done: 0, total: 3 });
		expect(p.level?.lessons.map((l) => l.state)).toEqual(['next', 'todo', 'todo']);
	});

	it('picks the first unfinished lesson mid-course', () => {
		const p = courseProgress({ ...base, completed: new Set(['a1-u01', 'a1-u02']) });
		expect(p.next?.id).toBe('a1-u03');
		expect(p).toMatchObject({ completedLessons: 2, pct: 40 });
		expect(p.level?.lessons.map((l) => l.state)).toEqual(['done', 'done', 'next']);
	});

	it('moves to the next level once a level is done', () => {
		const p = courseProgress({ ...base, completed: new Set(['a1-u01', 'a1-u02', 'a1-u03']) });
		expect(p.next?.id).toBe('a2-u01');
		expect(p.level).toMatchObject({ code: 'A2', done: 0, total: 2 });
	});

	it('starts from the learner’s level', () => {
		const p = courseProgress({ ...base, proficiencyLevel: 'A2' });
		expect(p.next?.id).toBe('a2-u01');
		expect(p.completedLessons).toBe(0);
	});

	it('follows the speaking track: prefixed progress, only units that exist', () => {
		const p = courseProgress({
			...base,
			prefix: 'speak:',
			available: new Set(['a1-u02', 'a1-u03', 'a2-u01']),
			completed: new Set(['speak:a1-u02', 'a1-u03'])
		});
		expect(p.next).toMatchObject({ id: 'a1-u03', href: '/lessons/structured/levantine?lessonId=speak%3Aa1-u03' });
		expect(p).toMatchObject({ totalLessons: 3, completedLessons: 1 });
	});

	it('marks the course finished when every lesson is done', () => {
		const p = courseProgress({ ...base, completed: new Set(modules.flatMap((m) => m.topics.map((t) => t.id))) });
		expect(p).toMatchObject({ next: null, finished: true, locked: false, pct: 100 });
		expect(p.level?.code).toBe('A2');
	});

	it('locks a free account after its one free lesson', () => {
		const fresh = courseProgress({ ...base, isSubscribed: false });
		expect(fresh.next?.id).toBe('a1-u01');
		expect(fresh.level?.lessons.map((l) => l.state)).toEqual(['next', 'locked', 'locked']);

		const after = courseProgress({ ...base, isSubscribed: false, completed: new Set(['a1-u01']) });
		expect(after).toMatchObject({ next: null, finished: false, locked: true, completedLessons: 1 });
	});
});

describe('canOpenLesson', () => {
	const next = { id: 'eg-a1-u02', title: 'Greetings', href: '/x' };
	it('lets subscribers reopen any lesson', () => {
		expect(canOpenLesson('eg-a1-u03', true, { next: null })).toBe(true);
	});
	it('lets a free account reopen only its free lesson', () => {
		expect(canOpenLesson('eg-a1-u02', false, { next })).toBe(true);
		expect(canOpenLesson('speak:eg-a1-u02', false, { next })).toBe(true);
		expect(canOpenLesson('eg-a1-u03', false, { next: null })).toBe(false);
	});
});
