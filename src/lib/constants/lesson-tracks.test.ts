import { describe, expect, it } from 'vitest';
import { GUIDED_EMAILS, GUIDED_OPEN } from './feature-flags';
import { defaultTrack, leftTrack } from './lesson-tracks';

const email = GUIDED_EMAILS[0];

describe('defaultTrack', () => {
	it('opens speaking for people with voice-led lessons', () => {
		expect(defaultTrack({ email }, 'levantine', false)).toBe('speaking');
		expect(defaultTrack({ email }, 'egyptian-arabic', false)).toBe('speaking');
		expect(defaultTrack({ email }, 'egyptian-arabic')).toBe('speaking');
	});

	it('keeps the place on Home of anyone part-way through the regular lessons', () => {
		expect(defaultTrack({ email }, 'levantine', true)).toBe('lessons');
	});

	it('lets the tab they chose win over everything else', () => {
		expect(defaultTrack({ email, preferred_track: 'speaking' }, 'levantine', true)).toBe('speaking');
		expect(
			defaultTrack({ email, preferred_track: 'lessons', learning_challenges: ['speaking'] }, 'levantine', false)
		).toBe('lessons');
	});

	it('always opens speaking where there are no regular lessons', () => {
		expect(defaultTrack({ email, preferred_track: 'lessons' }, 'darija', true)).toBe('speaking');
	});

	it('uses lessons for dialects without speaking units', () => {
		expect(defaultTrack({ email, preferred_track: 'speaking' }, 'saudi', false)).toBe('lessons');
	});

	it.skipIf(GUIDED_OPEN)('changes nothing for everyone else before launch', () => {
		expect(defaultTrack({ email: 'someone@example.com' }, 'levantine', false)).toBe('lessons');
		expect(defaultTrack(null, 'levantine', false)).toBe('lessons');
		expect(defaultTrack({ learning_challenges: ['speaking'] }, 'levantine', true)).toBe('speaking');
	});
});

describe('leftTrack', () => {
	it('drops a half-finished lesson only after they choose the other tab', () => {
		expect(leftTrack({ preferred_track: 'speaking' }, 'levantine', 'lessons')).toBe(true);
		expect(leftTrack({ preferred_track: 'speaking' }, 'levantine', 'speaking')).toBe(false);
		expect(leftTrack({ preferred_track: null }, 'levantine', 'lessons')).toBe(false);
	});

	it('drops an old written lesson where only speaking is left', () => {
		expect(leftTrack({ preferred_track: 'lessons' }, 'darija', 'lessons')).toBe(true);
		expect(leftTrack({ preferred_track: 'lessons' }, 'darija', 'speaking')).toBe(false);
	});

	it('never drops one in a dialect without speaking units', () => {
		expect(leftTrack({ preferred_track: 'speaking' }, 'saudi', 'lessons')).toBe(false);
	});
});
