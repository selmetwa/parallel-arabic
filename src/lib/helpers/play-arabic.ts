import { Howl } from 'howler';

let current: Howl | null = null;

/**
 * Speak Arabic with TTS and resolve when it has finished playing, so lines can
 * be played one after another (speaking-track conversations). Starting a new
 * line stops the one before. Rejects when TTS refuses (e.g. the free limit).
 */
export async function playArabic(text: string, dialect: string): Promise<void> {
	const res = await fetch('/api/text-to-speech', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ text, dialect })
	});
	if (!res.ok) throw new Error(`TTS ${res.status}`);
	const rate = parseFloat(res.headers.get('X-Playback-Rate') || '1.0');
	const url = URL.createObjectURL(await res.blob());

	stopArabic();
	return new Promise((resolve) => {
		const sound = new Howl({
			src: [url],
			rate,
			html5: true,
			format: ['mp3'],
			onend: () => done(),
			onstop: () => done(),
			onloaderror: () => done(),
			onplayerror: () => done()
		});
		function done() {
			URL.revokeObjectURL(url);
			if (current === sound) current = null;
			resolve();
		}
		current = sound;
		sound.play();
	});
}

export function stopArabic() {
	current?.stop();
	current = null;
}
