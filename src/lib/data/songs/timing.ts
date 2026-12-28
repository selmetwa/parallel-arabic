/** Longest a line stays highlighted when the next one is far away (an instrumental break). */
export const MAX_LINE_SECONDS = 7;
const LAST_LINE_SECONDS = 4;

/**
 * Turns tapped start times into the `start`/`dur` strings song files use:
 * each line lasts until the next one starts, capped at MAX_LINE_SECONDS.
 */
export function timingsFromStarts(starts: number[]): { start: string; dur: string }[] {
	return starts.map((start, i) => {
		const next = starts[i + 1];
		const dur = next === undefined ? LAST_LINE_SECONDS : Math.min(next - start, MAX_LINE_SECONDS);
		return { start: start.toFixed(2), dur: Math.max(dur, 0.5).toFixed(2) };
	});
}

/** True when every line has a time and they only go forward. */
export function startsAreValid(starts: (number | null)[]): starts is number[] {
	return (
		starts.length > 0 &&
		starts.every((s, i) => s !== null && s >= 0 && (i === 0 || s > (starts[i - 1] as number)))
	);
}
