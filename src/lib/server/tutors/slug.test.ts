import { describe, expect, it } from 'vitest';
import { pickSlug, slugBase } from './slug';

describe('slugBase', () => {
	it('keeps up to three words of the name, lowercased', () => {
		expect(slugBase('Maryam Muhammad Mustafa El-Sayed')).toBe('maryam-muhammad-mustafa');
	});
	it('strips accents and punctuation', () => {
		expect(slugBase("  Zoë O'Neil  ")).toBe('zoe-o-neil');
	});
	it('falls back for names with no Latin letters', () => {
		expect(slugBase('مريم')).toBe('tutor');
	});
});

describe('pickSlug', () => {
	it('adds a number when the slug is taken', () => {
		expect(pickSlug('Maryam', new Set(['maryam']))).toBe('maryam-2');
		expect(pickSlug('Maryam', new Set(['maryam', 'maryam-2']))).toBe('maryam-3');
	});
	it('never returns the name of a page under /tutors', () => {
		expect(pickSlug('Edit', new Set())).toBe('edit-2');
		expect(pickSlug('Apply', new Set())).toBe('apply-2');
	});
	it('never returns a dialect key', () => {
		expect(pickSlug('Levantine', new Set())).toBe('levantine-2');
		expect(pickSlug('Fusha', new Set())).toBe('fusha-2');
	});
});
