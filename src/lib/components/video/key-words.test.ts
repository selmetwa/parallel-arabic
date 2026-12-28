import { describe, expect, it } from 'vitest';
import { firstLineWith, keyWordPositions } from './key-words';
import { SONGS } from '$lib/data/songs';

const k = (arabic: string) => ({ arabic, transliteration: '', english: '' });

describe('keyWordPositions', () => {
	it('finds single and multi-word key words', () => {
		expect([...keyWordPositions('حبيبي يا نور العين', [k('نور العين')])]).toEqual([2, 3]);
		expect([...keyWordPositions('تملي في بالي', [k('تملي')])]).toEqual([0]);
	});

	it('ignores a leading و and alef spelling', () => {
		expect([...keyWordPositions('وإمتى وأنا اللي أختار', [k('إمتى')])]).toEqual([0]);
		expect([...keyWordPositions('ومهما تكون بعيد', [k('مهما')])]).toEqual([0]);
	});

	it('does not match inside other words', () => {
		expect(keyWordPositions('مشاعر', [k('مش')]).size).toBe(0);
	});
});

describe('song key words', () => {
	for (const song of SONGS) {
		it(`${song.slug}: every key word is sung somewhere`, () => {
			const lines = song.lines.map((l) => l.arabic);
			for (const word of song.vocab) expect(firstLineWith(lines, word), word.arabic).toBeGreaterThanOrEqual(0);
		});
	}
});
