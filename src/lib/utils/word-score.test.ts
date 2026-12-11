import { describe, expect, it } from 'vitest';
import { scoreBest, scoreWords } from './word-score';

const D = 'egyptian-arabic';

describe('scoreWords', () => {
	it('passes an exact match', () => {
		const s = scoreWords('أنا عايز شاي', 'أنا عايز شاي', D);
		expect(s.score).toBe(100);
		expect(s.missed).toEqual([]);
		expect(s.words.every((w) => w.status === 'ok')).toBe(true);
	});

	it('flags a missing word', () => {
		const s = scoreWords('أنا عايز شاي من فضلك', 'أنا عايز من فضلك', D);
		expect(s.missed).toEqual([2]);
		expect(s.score).toBe(80);
	});

	it('ignores an extra word', () => {
		const s = scoreWords('عايز شاي', 'يعني عايز شاي', D);
		expect(s.missed).toEqual([]);
		expect(s.score).toBe(100);
	});

	it('ignores harakat, alef forms and taa marbuta', () => {
		const s = scoreWords('أَنا عايِز قَهْوَة', 'انا عايز قهوه', D);
		expect(s.score).toBe(100);
	});

	it('marks a near miss as close', () => {
		const s = scoreWords('مستشفى', 'مستشفا', D);
		expect(s.words[0].status).not.toBe('missed');
	});

	it('scores nothing heard as all missed', () => {
		const s = scoreWords('أنا عايز شاي', '', D);
		expect(s.score).toBe(0);
		expect(s.missed).toEqual([0, 1, 2]);
	});
});

describe('scoreBest', () => {
	it('picks the closest accepted answer', () => {
		const s = scoreBest(['أنا كويس', 'الحمد لله'], 'الحمد لله', D);
		expect(s.target).toBe(1);
		expect(s.score).toBe(100);
	});
});
