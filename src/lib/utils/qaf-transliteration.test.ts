import { describe, expect, it } from 'vitest';
import { fixQafPair, fixQafTransliterations } from './qaf-transliteration';

describe('fixQafPair', () => {
	it('writes ق as 2', () => {
		expect(fixQafPair('وَاقِف', 'waqif')).toBe('wa2if');
		expect(fixQafPair('قهوة', 'qahwa')).toBe('2ahwa');
		expect(fixQafPair('حقّ', '7aqq')).toBe('7a22');
	});

	it('fixes word by word when the words line up', () => {
		expect(fixQafPair('أنا واقف هنا', 'ana waqif hena')).toBe('ana wa2if hena');
		expect(fixQafPair('قريت القرآن', 'qareet el-qur2aan')).toBe('2areet el-qur2aan');
	});

	it('leaves the Quran, g, and words without ق alone', () => {
		expect(fixQafPair('القرآن', 'el-qur2aan')).toBe('el-qur2aan');
		expect(fixQafPair('بقول', 'bagool')).toBe('bagool');
		expect(fixQafPair('كتاب', 'kitaab')).toBe('kitaab');
	});

	it('changes everything when the words do not line up, unless the Quran is in it', () => {
		expect(fixQafPair('واقف دلوقتي', 'waqif hena dilwaqti')).toBe('wa2if hena dilwa2ti');
		expect(fixQafPair('القرآن قديم', 'el-qur2aan-qadeem')).toBe('el-qur2aan-qadeem');
	});
});

describe('fixQafTransliterations', () => {
	const sentence = () => ({
		arabic: 'القهوة سخنة',
		arabicTashkeel: 'القَهوة سُخنة',
		transliteration: 'el-qahwa sokhna',
		wordAlignments: [{ arabic: 'القهوة', english: 'the coffee', transliteration: 'el-qahwa' }]
	});

	it('fixes nested lesson items and word alignments for Egyptian and Levantine', () => {
		const lesson = { steps: [{ sentences: [sentence()] }] };
		fixQafTransliterations(lesson, 'egyptian-arabic');
		const s = lesson.steps[0].sentences[0];
		expect(s.transliteration).toBe('el-2ahwa sokhna');
		expect(s.wordAlignments[0].transliteration).toBe('el-2ahwa');
		expect(fixQafTransliterations(sentence(), 'levantine').transliteration).toBe('el-2ahwa sokhna');
	});

	it('fixes the story shape ({ text } fields)', () => {
		const story = { sentences: [{ arabic: { text: 'قلت' }, transliteration: { text: 'qult' } }] };
		fixQafTransliterations(story, 'levantine');
		expect(story.sentences[0].transliteration.text).toBe('2ult');
	});

	it('leaves other dialects alone', () => {
		for (const d of ['fusha', 'iraqi', 'khaleeji', 'saudi', 'darija', null]) {
			expect(fixQafTransliterations(sentence(), d).transliteration).toBe('el-qahwa sokhna');
		}
	});
});
