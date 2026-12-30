import type { Track } from '$lib/constants/lesson-tracks';

/** Remember the track they chose, so the course page and Home open on it next time. */
export function saveTrack(preferred_track: Track) {
	fetch('/api/user-preferences', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ preferred_track }),
		keepalive: true
	}).catch(() => {});
}
