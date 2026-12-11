import { describe, expect, it } from 'vitest';
import { sameArabicLetters, tashkeelOrPlain } from './arabic-normalization';

describe('sameArabicLetters', () => {
	it('ignores diacritics and letter variants', () => {
		expect(sameArabicLetters('مدرسة', 'مَدْرَسَه')).toBe(true);
		expect(sameArabicLetters('أنا', 'انا')).toBe(true);
	});

	it('tells a respelled word apart', () => {
		expect(sameArabicLetters('بتشتغل', 'تَشْتَغِل')).toBe(false);
	});
});

describe('tashkeelOrPlain', () => {
	it('shows the tashkeel copy when it is the same word', () => {
		expect(tashkeelOrPlain('بتشتغل', 'بِتِشْتَغَل')).toBe('بِتِشْتَغَل');
	});

	it('falls back to the checked spelling when the copy is respelled', () => {
		expect(tashkeelOrPlain('بتشتغل', 'تَشْتَغِل')).toBe('بتشتغل');
		expect(tashkeelOrPlain('المبنى بيتحكم', 'المَبْنَى يَتَحَكَّم')).toBe('المبنى بيتحكم');
	});

	it('uses the plain text when there is no copy', () => {
		expect(tashkeelOrPlain('بتشتغل', undefined)).toBe('بتشتغل');
		expect(tashkeelOrPlain('بتشتغل', '')).toBe('بتشتغل');
	});
});
