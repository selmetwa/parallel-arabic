import { describe, expect, it } from 'vitest';
import { activeNavHref, getNavSections, sectionHasHref } from './nav';

const sections = getNavSections({}, 'levantine');
const library = sections.find((s) => s.title === 'Library')!;

describe('nav', () => {
	it('keeps the course, review, tutor and games at the top', () => {
		expect(sections[0].groups[0].items.map((i) => i.label)).toEqual(['Home', 'Course', 'Review', 'Tutor', 'Games']);
		expect(library.collapsible).toBe(true);
	});

	it('highlights the most specific item only', () => {
		expect(activeNavHref(sections, '/review/all-words')).toBe('/review/all-words');
		expect(activeNavHref(sections, '/review')).toBe('/review');
		expect(activeNavHref(sections, '/')).toBe('/');
		expect(activeNavHref(sections, '/lessons/structured/levantine')).toBe('/lessons/structured/levantine');
		expect(activeNavHref(sections, '/learn/game/play')).toBe('/learn/game');
		expect(activeNavHref(sections, '/alphabet-new')).toBe(null);
	});

	it('opens Library for its own pages', () => {
		expect(sectionHasHref(library, activeNavHref(sections, '/stories/abc'))).toBe(true);
		expect(sectionHasHref(library, activeNavHref(sections, '/tutor'))).toBe(false);
	});

	it('shows Word Lists only for Egyptian', () => {
		const labels = (d: string) => getNavSections(null, d).flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.label)));
		expect(labels('egyptian-arabic')).toContain('Word Lists');
		expect(labels('levantine')).not.toContain('Word Lists');
		expect(labels('levantine')).toContain('Login');
	});
});
