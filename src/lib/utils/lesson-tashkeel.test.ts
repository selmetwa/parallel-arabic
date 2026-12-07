import { describe, expect, it } from 'vitest';
import { addTashkeel, displayArabic, tashkeelKey } from './lesson-tashkeel';

const map = {
	'صباح الخير': 'صْبَاحْ الْخِيرْ',
	'كيف داير': 'كِيفْ دَايَرْ',
	'لباس': 'لَبَاسْ'
};

describe('lesson tashkeel', () => {
	it('keys ignore existing tashkeel and extra spaces', () => {
		expect(tashkeelKey('صَبَاح  الْخِيرْ')).toBe('صباح الخير');
	});

	it('replaces a whole phrase and keeps edge punctuation', () => {
		expect(addTashkeel('كيف داير؟', map)).toBe('كِيفْ دَايَرْ؟');
	});

	it('handles Arabic inside English prose', () => {
		expect(addTashkeel("Say 'صباح الخير' in the morning.", map)).toBe(
			"Say 'صْبَاحْ الْخِيرْ' in the morning."
		);
	});

	it('falls back to word by word, leaving unknown words alone', () => {
		expect(addTashkeel('لباس، شنو خبارك', map)).toBe('لَبَاسْ، شنو خبارك');
	});

	it('strips tashkeel when the toggle is off', () => {
		expect(displayArabic('صَبَاح الْخِيرْ', false, map)).toBe('صباح الخير');
	});
});

describe('darija tashkeel map', () => {
	const lessons = import.meta.glob<Record<string, unknown>>('/src/lib/data/lessons/darija/*.json', {
		eager: true,
		import: 'default'
	});
	const darija = import.meta.glob<Record<string, string>>('/src/lib/data/lessons/tashkeel/darija.json', {
		eager: true,
		import: 'default'
	})['/src/lib/data/lessons/tashkeel/darija.json'];

	function arabicStrings(value: unknown, out: string[] = []): string[] {
		if (typeof value === 'string') {
			if (/[\u0621-\u064A]{2}/.test(value)) out.push(value);
		} else if (Array.isArray(value)) value.forEach((v) => arabicStrings(v, out));
		else if (value && typeof value === 'object') {
			for (const [k, v] of Object.entries(value)) if (k !== 'audioText' && k !== 'diacriticalNotes') arabicStrings(v, out);
		}
		return out;
	}

	it('every map value is its key with tashkeel added', () => {
		for (const [key, value] of Object.entries(darija)) expect(tashkeelKey(value)).toBe(key);
	});

	it('covers every Arabic phrase in the darija lessons', () => {
		const missing = Object.values(lessons)
			.flatMap((lesson) => arabicStrings(lesson))
			.flatMap((s) => s.match(/[\u0600-\u06FF]+(?:[ \u00A0]+[\u0600-\u06FF]+)*/g) ?? [])
			.map((run) => tashkeelKey(run).replace(/^[\u060C\u061F\s]+|[\u060C\u061F\s]+$/g, ''))
			.filter((key) => key.length > 1 && !darija[key]);
		expect([...new Set(missing)]).toEqual([]);
	});
});

describe('fallback for phrases the map lacks', () => {
	it('uses the fallback when it vowels the phrase, keeping edge punctuation', () => {
		const out = addTashkeel('السلام، صباح الخير.', {}, () => 'السَّلَامْ، صْبَاحْ الْخِيرْ');
		expect(out).toBe('السَّلَامْ، صْبَاحْ الْخِيرْ.');
	});

	it('falls back to the map word by word while the fallback has nothing yet', () => {
		expect(addTashkeel('لباس، شنو خبارك', { لباس: 'لَبَاسْ' }, (p) => p)).toBe('لَبَاسْ، شنو خبارك');
	});
});
