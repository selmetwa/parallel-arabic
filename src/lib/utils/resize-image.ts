/**
 * Shrinks an image in the browser before upload: at most `maxSide` px on its longest side,
 * re-encoded as WebP (JPEG where WebP encoding isn't supported). Keeps uploads small and
 * strips any location data that was in the original file.
 */
export async function resizeImage(file: File, maxSide = 600, quality = 0.85): Promise<Blob> {
	const bitmap = await createImageBitmap(file);
	const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
	const width = Math.round(bitmap.width * scale);
	const height = Math.round(bitmap.height * scale);

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Could not process the image');
	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();

	const encode = (type: string) =>
		new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
	const webp = await encode('image/webp');
	if (webp && webp.type === 'image/webp') return webp;
	const jpeg = await encode('image/jpeg');
	if (!jpeg) throw new Error('Could not process the image');
	return jpeg;
}
