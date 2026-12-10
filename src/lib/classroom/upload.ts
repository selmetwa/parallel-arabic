/** Client-side check for a notes upload. Same rules as read-source.ts on the server. */
export const NOTES_ACCEPT = '.docx,.pdf,.jpg,.jpeg,.png,.webp';
export const NOTES_MAX_BYTES = 4 * 1024 * 1024;

/** An error to show, or null when the file is fine. */
export function notesFileError(file: { name: string; size: number }): string | null {
	const name = file.name.toLowerCase();
	if (name.endsWith('.doc')) return 'Old .doc files are not supported. Save it as .docx or PDF and upload again.';
	if (!/\.(docx|pdf|jpe?g|png|webp)$/.test(name)) return 'Upload a .docx, .pdf or a photo.';
	if (file.size > NOTES_MAX_BYTES) return 'That file is over 4 MB.';
	return null;
}
