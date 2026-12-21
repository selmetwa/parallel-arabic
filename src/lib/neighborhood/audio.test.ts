import { existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { learnClip, lifelineClip, reactionClip, scriptClip } from './audio';
import { CHARACTER_IDS } from './cast';
import { CHAPTERS } from './chapters';
import { LIFELINES } from './lifelines';

const onDisk = (url: string) => existsSync(join(process.cwd(), 'static', url));

describe('recorded audio', () => {
	it('has every learn phrase and scripted line', () => {
		const missing: string[] = [];
		for (const c of CHAPTERS) {
			for (const p of c.learn) if (!onDisk(learnClip(c.id, p.id))) missing.push(learnClip(c.id, p.id));
			for (const s of c.scenes) {
				if (s.mode !== 'scripted') continue;
				for (const id of Object.keys(s.script.text))
					if (!onDisk(scriptClip(s.script.id, id))) missing.push(scriptClip(s.script.id, id));
			}
		}
		expect(missing, 'run npm run generate:neighborhood-audio').toEqual([]);
	});

	it('has the lifelines and every character reaction', () => {
		for (const l of LIFELINES) expect(onDisk(lifelineClip(l.id)), l.id).toBe(true);
		for (const id of CHARACTER_IDS) expect(onDisk(reactionClip(id)), id).toBe(true);
	});
});
