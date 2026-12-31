<script lang="ts">
	import { onDestroy } from 'svelte';
	import { checkMediaRecorderSupport, describeRecordingError, micErrorReason, transcribe } from '$lib/utils/pronunciation';
	import { trackEvent } from '$lib/analytics';

	// Only the speaking course uses this button (via LessonSayLine).
	const trackError = (kind: 'unsupported' | 'mic' | 'too_short' | 'transcribe', dialect: string, why = {}) =>
		trackEvent('speaking_mic_error', { kind, dialect, ...why });

	interface Props {
		dialect: string;
		/** What the recognizer heard. */
		onHeard: (heard: string) => void;
		label?: string;
		disabled?: boolean;
	}

	let { dialect, onHeard, label = 'Tap to speak', disabled = false }: Props = $props();

	let status = $state<'idle' | 'recording' | 'processing'>('idle');
	let error = $state('');
	let recorder: MediaRecorder | null = null;
	let stream: MediaStream | null = null;
	let chunks: Blob[] = [];

	async function start() {
		error = '';
		if (!checkMediaRecorderSupport()) {
			error = 'This browser can’t record audio.';
			trackError('unsupported', dialect);
			return;
		}
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch (e) {
			error = describeRecordingError(e);
			trackError('mic', dialect, micErrorReason(e));
			return;
		}
		chunks = [];
		recorder = new MediaRecorder(stream);
		recorder.ondataavailable = (e) => {
			if (e.data.size > 0) chunks.push(e.data);
		};
		recorder.onstop = submit;
		recorder.start();
		status = 'recording';
	}

	function stop() {
		if (recorder?.state === 'recording') recorder.stop();
	}

	async function submit() {
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		const blob = new Blob(chunks, { type: 'audio/webm' });
		chunks = [];
		if (blob.size < 1000) {
			status = 'idle';
			error = 'That was too short. Hold on a little longer.';
			trackError('too_short', dialect);
			return;
		}
		status = 'processing';
		try {
			onHeard(await transcribe(blob, dialect));
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not hear that. Try again.';
			trackError('transcribe', dialect);
		} finally {
			status = 'idle';
		}
	}

	onDestroy(() => {
		if (recorder) recorder.onstop = null;
		if (recorder?.state === 'recording') recorder.stop();
		stream?.getTracks().forEach((t) => t.stop());
	});
</script>

<div class="mic-wrap">
	<button
		type="button"
		class="mic"
		class:on={status === 'recording'}
		disabled={disabled || status === 'processing'}
		onclick={status === 'recording' ? stop : start}
		aria-label={status === 'recording' ? 'Stop recording' : label}
	>
		{#if status === 'recording'}
			<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
		{:else}
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
				<rect x="9" y="2" width="6" height="12" rx="3" />
				<path stroke-linecap="round" d="M5 11a7 7 0 0 0 14 0M12 18v3" />
			</svg>
		{/if}
	</button>
	<span class="mic-label" aria-live="polite">
		{status === 'recording' ? 'Listening… tap to stop' : status === 'processing' ? 'Checking…' : label}
	</span>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
	.mic-wrap {
		display: grid;
		justify-items: center;
		gap: 0.45rem;
	}
	.mic {
		display: grid;
		place-items: center;
		width: 4.25rem;
		height: 4.25rem;
		border-radius: 50%;
		color: #fff;
		background: var(--accent, var(--brand));
		box-shadow: 0 5px 0 var(--deep, var(--tile6));
		cursor: pointer;
		transition:
			transform 0.14s ease,
			box-shadow 0.14s ease;
	}
	.mic:active:not(:disabled) {
		transform: translateY(4px);
		box-shadow: 0 1px 0 var(--deep, var(--tile6));
	}
	.mic:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.mic.on {
		background: #ef4444;
		box-shadow: 0 5px 0 #b91c1c;
		animation: pulse 1.2s ease-in-out infinite;
	}
	.mic svg {
		width: 1.75rem;
		height: 1.75rem;
	}
	.mic-label {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text2);
	}
	.error {
		font-size: 0.85rem;
		color: #ef4444;
		text-align: center;
	}
	@keyframes pulse {
		50% {
			transform: scale(1.06);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mic.on {
			animation: none;
		}
	}
</style>
