import { ElevenLabsClient } from 'elevenlabs';
import { env } from '$env/dynamic/private';
import { NUR_ENABLED } from '$lib/constants/feature-flags';
import { nurVoiceFor, type VarietyInfo } from '$lib/constants/varieties';
import { getVoiceConfig } from '$lib/utils/voice-config';

const EESI_SPEECH_URL = 'https://api.eesi.ai/v1/audio/speech';

let elevenlabs: ElevenLabsClient | null = null;

interface SpeechOptions {
	/** Already spelled for speech. */
	text: string;
	dialect: string;
	variety?: VarietyInfo;
	/** Short game clips use ElevenLabs' small format; EESI has one mp3 format. */
	small?: boolean;
	/** An ElevenLabs voice by name, for a character who must not sound like the default voice. */
	voice?: string;
}

export type SpeechProvider = 'nur' | 'elevenlabs';

/**
 * MP3 audio of `text` in the dialect's voice: Nur (EESI) when NUR_ENABLED, else
 * ElevenLabs. If Nur can't answer (no key, out of credits, an outage), ElevenLabs
 * speaks instead, so audio never goes silent. `provider` says which one did.
 */
export async function synthesizeSpeech({
	text,
	dialect,
	variety,
	small,
	voice
}: SpeechOptions): Promise<{ audio: Buffer; provider: SpeechProvider }> {
	if (voice) return { audio: await elevenLabsSpeech(text, dialect, small, voice), provider: 'elevenlabs' };
	if (NUR_ENABLED) {
		if (env.EESI_API_KEY) {
			try {
				return { audio: await nurSpeech(text, dialect, variety), provider: 'nur' };
			} catch (err) {
				console.warn('[tts] Nur failed, falling back to ElevenLabs:', err instanceof Error ? err.message : err);
			}
		} else {
			console.warn('[tts] NUR_ENABLED but EESI_API_KEY is not set; using ElevenLabs');
		}
	}
	return { audio: await elevenLabsSpeech(text, dialect, small), provider: 'elevenlabs' };
}

async function nurSpeech(text: string, dialect: string, variety?: VarietyInfo): Promise<Buffer> {
	const { voice, language } = nurVoiceFor(dialect, variety);
	const res = await fetch(EESI_SPEECH_URL, {
		method: 'POST',
		headers: { Authorization: `Bearer ${env.EESI_API_KEY}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ model: 'nur-v1', voice, input: text, speed: 0.9, ...(language && { language }) })
	});
	if (!res.ok) throw new Error(`EESI speech failed (${res.status}): ${await res.text()}`);
	return Buffer.from(await res.arrayBuffer());
}

async function elevenLabsSpeech(text: string, dialect: string, small?: boolean, voiceName?: string): Promise<Buffer> {
	if (!env.ELEVENLABS_API_KEY) throw new Error('Missing ELEVENLABS_API_KEY');
	elevenlabs ??= new ElevenLabsClient({ apiKey: env.ELEVENLABS_API_KEY });
	const voice = getVoiceConfig(dialect);
	const stream = await elevenlabs.generate({
		voice: voiceName ?? voice.voice,
		model_id: 'eleven_turbo_v2_5',
		text,
		...(small && { output_format: 'mp3_22050_32' as const }),
		voice_settings: { stability: voice.stability, similarity_boost: voice.similarity_boost }
	});
	const chunks: Uint8Array[] = [];
	for await (const chunk of stream) chunks.push(chunk);
	return Buffer.concat(chunks);
}
