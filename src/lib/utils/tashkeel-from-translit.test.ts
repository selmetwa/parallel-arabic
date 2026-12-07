import { describe, expect, it } from 'vitest';
import { tashkeelFromTranslit } from './tashkeel-from-translit';
import { stripArabicDiacritics } from './arabic-normalization';

describe('tashkeelFromTranslit', () => {
	it.each([
		['كيسقط', 'kaysqet', 'كَيْسْقِطْ'],
		['سافرنا', 'safirna', 'سَافِرْنَا'],
		['عاقبوا', '3aqabu', 'عَاقَبُوا'],
		['بزاف', 'bzzaf', 'بْزَّافْ'],
		['ما تشغلوا', 'ma tshaghghlu', 'مَا تْشَغّْلُوا'],
		['السلام', 'es-salam', 'السَّلَامْ'],
		['الكتاب', 'el-ktab', 'الْكْتَابْ'],
		['مدرسة', 'madrasa', 'مَدْرَسَة'],
		['لاقى، لقى', 'laʔa , laʔa', 'لَاقَى، لَقَى']
	])('%s + %s', (arabic, translit, expected) => {
		expect(tashkeelFromTranslit(arabic, translit).normalize('NFC')).toBe(expected.normalize('NFC'));
	});

	it('leaves text that already has tashkeel alone', () => {
		expect(tashkeelFromTranslit('كَتَبَ', 'kataba')).toBe('كَتَبَ');
	});

	it('returns the input when word counts differ', () => {
		expect(tashkeelFromTranslit('كيف داير', 'kidayr')).toBe('كيف داير');
	});

	it('leaves a word plain when it cannot align, keeping the others', () => {
		expect(tashkeelFromTranslit('ما زززز', 'ma xyz')).toBe('مَا زززز');
	});
});

describe('conjugation coverage', () => {
	const files = import.meta.glob<Record<string, unknown>>('/src/lib/data/verb-conjugations/*/*.json', {
		eager: true,
		import: 'default'
	});

	function pairs(value: unknown, out: { arabic: string; transliteration: string }[] = []) {
		if (Array.isArray(value)) value.forEach((v) => pairs(v, out));
		else if (value && typeof value === 'object') {
			const o = value as Record<string, unknown>;
			if (typeof o.arabic === 'string' && typeof o.transliteration === 'string') {
				out.push({ arabic: o.arabic, transliteration: o.transliteration });
			}
			Object.values(o).forEach((v) => pairs(v, out));
		}
		return out;
	}

	const byDialect = new Map<string, { arabic: string; transliteration: string }[]>();
	for (const [path, data] of Object.entries(files)) {
		const dialect = path.split('/').at(-2)!;
		byDialect.set(dialect, [...(byDialect.get(dialect) ?? []), ...pairs(data)]);
	}

	it.each([...byDialect.keys()].filter((d) => d !== 'fusha'))('%s: most forms get full tashkeel and no letters change', (dialect) => {
		const forms = byDialect.get(dialect)!;
		let full = 0;
		for (const { arabic, transliteration } of forms) {
			const out = tashkeelFromTranslit(arabic, transliteration);
			expect(stripArabicDiacritics(out)).toBe(stripArabicDiacritics(arabic));
			if (out.split(/\s+/).every((w) => !/[\u0621-\u064A]/.test(w) || /[\u064B-\u0652]/.test(w))) full++;
		}
		expect(full / forms.length).toBeGreaterThan(0.95);
	});
});
