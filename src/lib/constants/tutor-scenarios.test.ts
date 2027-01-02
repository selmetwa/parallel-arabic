import { describe, expect, it } from 'vitest';
import { stripArabicDiacritics } from '$lib/utils/arabic-normalization';
import { TUTOR_SCENARIOS } from './tutor-scenarios';

const lines = TUTOR_SCENARIOS.flatMap((s) => Object.entries(s.dialogs).flatMap(([dialect, d]) => d!.lines.map((l) => ({ ...l, where: `${s.id} ${dialect}` }))));

describe('scenario lines', () => {
	it('have a voweled copy with the same letters', () => {
		for (const l of lines) expect(stripArabicDiacritics(l.arabicTashkeel), l.where).toBe(stripArabicDiacritics(l.arabic));
	});
	it('mark every word longer than two letters', () => {
		const bare = lines.flatMap((l) => l.arabicTashkeel.match(/[ء-ْٰ]+/g)!.filter((w) => w.length > 2 && !/[ً-ْٰ]/.test(w)).map((w) => `${l.where}: ${w}`));
		// A long vowel needs no mark (هاد، باي), and every voice knows لله.
		expect(bare.filter((b) => !/ا|لله/.test(b))).toEqual([]);
	});
});
