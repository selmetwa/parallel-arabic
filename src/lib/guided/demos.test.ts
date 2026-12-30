import { describe, expect, it } from 'vitest';
import { GUIDED_DEMOS } from './demos';
import type { GuidedScript } from './types';

const scripts = import.meta.glob<GuidedScript>('../data/guided/*/*.json', { eager: true, import: 'default' });

describe.each(GUIDED_DEMOS)('$label demo', (demo) => {
	it('only plays clips its lesson still uses, with the words they say', () => {
		const spoken = new Map<string, string>();
		for (const beat of scripts[`../data/guided/${demo.dialect}/${demo.lesson}.json`].steps.flatMap((s) => s.beats)) {
			for (const seg of [...beat.say, ...(beat.ask ? [beat.ask.normal] : [])]) spoken.set(seg.clip, seg.text);
		}
		for (const line of demo.lines) {
			expect(spoken.get(line.clip)).toBe(line.text);
			for (const p of line.phrases) expect(spoken.get(p.clip)).toBe(p.arabic);
		}
	});
});
