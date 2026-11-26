/** Longest edge, in pixels, that listing photos are scaled down to before upload. */
const MAX_EDGE = 2048;
/** Files smaller than this are sent as they are. */
const SKIP_BELOW_BYTES = 1024 * 1024;
const JPEG_QUALITY = 0.85;

/**
 * Shrinks phone photos (often 5–10 MB) before upload: scales them to at most MAX_EDGE on the long
 * side and re-encodes them as JPEG. Anything it can't decode (HEIC on some browsers), GIFs and
 * small files are returned unchanged, and so is any file the re-encode would make larger.
 */
export async function compressImage(file: File): Promise<File> {
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml' ||
    file.size < SKIP_BELOW_BYTES
  ) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff'; // JPEG has no alpha: give transparent PNGs a white background.
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  }
}

export function compressImages(files: File[]): Promise<File[]> {
  return Promise.all(files.map(compressImage));
}
