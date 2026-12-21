/**
 * The story's recorded clips (scripts/generate-neighborhood-audio.ts), and one
 * player for them, so a new line always cuts off the last.
 */
import type { CharacterId } from './cast';
import type { LifelineId } from './lifelines';

const BASE = '/neighborhood/audio';

export const learnClip = (chapterId: string, phraseId: string) => `${BASE}/learn/${chapterId}/${phraseId}.mp3`;
export const scriptClip = (scriptId: string, lineId: string) => `${BASE}/${scriptId}/${lineId}.mp3`;
export const lifelineClip = (id: LifelineId) => `${BASE}/lifelines/${id}.mp3`;
export const reactionClip = (characterId: CharacterId) => `${BASE}/reactions/${characterId}.mp3`;

let current: HTMLAudioElement | null = null;

/** Plays a clip; resolves when it ends (or fails, so a missing file never blocks a scene). */
export function playClip(src: string, rate = 1): Promise<void> {
	stopClip();
	const audio = new Audio(src);
	audio.playbackRate = rate;
	current = audio;
	return new Promise((resolve) => {
		audio.onended = () => resolve();
		audio.onerror = () => resolve();
		audio.play().catch(() => resolve());
	});
}

export function stopClip() {
	current?.pause();
	current = null;
}
