import { describe, expect, it } from 'vitest';
import { categoryLabel, dictionaryHref, dictionarySlugBase, isUuid, topicSlug } from './dictionary';

describe('dictionarySlugBase', () => {
	it('joins the first English sense and the transliteration', () => {
		expect(dictionarySlugBase('book', 'kitaab')).toBe('book-kitaab');
		expect(dictionarySlugBase('to go out, to leave', 'xarag')).toBe('go-out-kharag');
	});

	it('drops brackets and maps IPA letters to 3/7/2', () => {
		expect(dictionarySlugBase('(baseball) cap', 'ʔubbaʕa')).toBe('cap-2ubba2a');
		expect(dictionarySlugBase('love', 'ḥubb')).toBe('love-7ubb');
	});

	it('falls back to English alone, or "word"', () => {
		expect(dictionarySlugBase('apple', '')).toBe('apple');
		expect(dictionarySlugBase('?', '')).toBe('word');
	});

	it('keeps long glosses short', () => {
		expect(dictionarySlugBase('a very long english gloss that keeps going on', 'x')).toBe(
			'a-very-long-english-gloss-that-kh'
		);
	});
});

describe('topicSlug', () => {
	it('merges numbered categories', () => {
		expect(topicSlug('media')).toBe('media');
		expect(topicSlug('media_2')).toBe('media');
		expect(topicSlug('food_and_drink_5')).toBe('food-and-drink');
		expect(topicSlug('sports__and__hobbies')).toBe('sports-and-hobbies');
		expect(topicSlug('all')).toBe('everyday-words');
	});

	it('labels "__and__" as one ampersand', () => {
		expect(categoryLabel('emotions__and__personality_traits')).toBe('Emotions & personality traits');
	});
});

describe('dictionaryHref', () => {
	it('prefers the slug', () => {
		expect(dictionaryHref('fusha', { id: 'abc', slug: 'book-kitaab' })).toBe('/dictionary/fusha/book-kitaab');
		expect(dictionaryHref('fusha', { id: 'abc', slug: null })).toBe('/dictionary/fusha/abc');
	});
});

describe('isUuid', () => {
	it('tells ids from slugs', () => {
		expect(isUuid('03156498-777f-4a48-86d9-c2c90ba6c88e')).toBe(true);
		expect(isUuid('book-kitaab')).toBe(false);
	});
});
