/** Minimal typing for the parts of the YouTube IFrame API the players use. */
export interface YTPlayer {
	playVideo(): void;
	pauseVideo(): void;
	seekTo(seconds: number, allowSeekAhead: boolean): void;
	getCurrentTime(): number;
	setPlaybackRate(rate: number): void;
	destroy(): void;
}

interface YTNamespace {
	Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayer;
	PlayerState: { PLAYING: number };
}

type YTWindow = Window & { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };

let loading: Promise<YTNamespace> | null = null;

/** Loads the IFrame API once; later calls get the same promise. */
export function loadYouTubeApi(): Promise<YTNamespace> {
	const w = window as YTWindow;
	if (w.YT?.Player) return Promise.resolve(w.YT);
	loading ??= new Promise((resolve) => {
		const previous = w.onYouTubeIframeAPIReady;
		w.onYouTubeIframeAPIReady = () => {
			previous?.();
			resolve(w.YT!);
		};
		const tag = document.createElement('script');
		tag.src = 'https://www.youtube.com/iframe_api';
		document.head.appendChild(tag);
	});
	return loading;
}

/** The video id from a watch, youtu.be or embed URL. */
export function youtubeId(url: string | undefined): string | null {
	if (!url) return null;
	const match = url.match(/(?:watch\?v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
	return match?.[1] ?? null;
}
