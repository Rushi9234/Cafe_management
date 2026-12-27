export async function shrinkImageInBrowser(
  file: File,
  maxSide = 1600,
  maxBytes = 2 * 1024 * 1024
): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('UNSUPPORTED_IMAGE');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.85, 0.72, 0.58]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', quality)
      );
      if (blob && blob.size <= maxBytes) {
        return new File([blob], 'dish.webp', { type: 'image/webp' });
      }
    }

    const fallback = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.6)
    );
    if (!fallback || fallback.size > maxBytes) {
      throw new Error('IMAGE_TOO_LARGE');
    }
    return new File([fallback], 'dish.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}
