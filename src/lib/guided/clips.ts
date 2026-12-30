import { dev } from '$app/environment';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';

/** The mp3s aren't in git: the dev server plays the local recordings, the live app the uploaded ones. */
const CLIPS = dev ? '/audio/guided' : `${PUBLIC_SUPABASE_URL}/storage/v1/object/public/guided-audio`;

export const clipUrl = (clip: string) => `${CLIPS}/${clip}.mp3`;
