/**
 * Tutor profile photos. The browser shrinks them before upload (src/lib/utils/resize-image.ts);
 * this checks what arrives and stores it in the public tutor-photos bucket under an unguessable name.
 */
import { randomBytes } from 'node:crypto';
import { supabase } from '$lib/supabaseClient';
import { PROFILE_LIMITS } from '$lib/constants/tutors';
import { PHOTO_BUCKET } from './store';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** The uploaded photo, if one was sent and it's usable; an error message if it isn't. */
export function readPhoto(form: FormData): { file: File | null } | { error: string } {
	const file = form.get('photo');
	if (!(file instanceof File) || file.size === 0) return { file: null };
	if (!TYPES[file.type]) return { error: 'Photo: use a JPG, PNG or WebP image.' };
	if (file.size > PROFILE_LIMITS.photoMaxBytes) return { error: 'Photo: the image is too large (2 MB at most).' };
	return { file };
}

/** Stores the photo and returns its path in the bucket. */
export async function uploadPhoto(profileId: string, file: File): Promise<string> {
	const path = `${profileId}/${randomBytes(8).toString('hex')}.${TYPES[file.type]}`;
	const { error } = await supabase.storage
		.from(PHOTO_BUCKET)
		.upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: file.type, upsert: false });
	if (error) throw new Error(`Failed to upload tutor photo: ${error.message}`);
	return path;
}
