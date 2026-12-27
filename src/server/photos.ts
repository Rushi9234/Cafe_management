import 'server-only';
import { randomUUID } from 'node:crypto';
import sharp, { type Metadata } from 'sharp';
import { AppError } from '@/lib/errors';
import { requireStaff } from './auth';
import { getSupabaseAdmin } from './db';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif']);

export async function validateAndProcessPhoto(buffer: Buffer): Promise<Buffer> {
  if (!Buffer.isBuffer(buffer) || buffer.byteLength === 0) {
    throw new AppError('BAD_INPUT', 'Empty image', 400);
  }
  if (buffer.byteLength > MAX_BYTES) {
    throw new AppError('BAD_INPUT', 'Image must be 5 MB or smaller', 400);
  }

  let meta: Metadata;
  try {
    meta = await sharp(buffer, { limitInputPixels: 25_000_000 }).metadata();
  } catch {
    throw new AppError('BAD_INPUT', 'Invalid image file', 400);
  }

  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new AppError('BAD_INPUT', 'Unsupported image format', 400);
  }

  // Re-encode to WebP without metadata (strips EXIF, GPS, camera info).
  return sharp(buffer, { limitInputPixels: 25_000_000 })
    .rotate()
    .resize(800, 600, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

export async function uploadDishPhoto(
  cafeSlug: string,
  buffer: Buffer
): Promise<string> {
  const staff = await requireStaff(cafeSlug, 'manager');
  const cleanWebp = await validateAndProcessPhoto(buffer);

  const objectPath = `${staff.cafeId}/${randomUUID()}.webp`;
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage
    .from('menu-photos')
    .upload(objectPath, cleanWebp, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new AppError('UNKNOWN', 'Photo upload failed', 500);
  }

  const { data } = admin.storage.from('menu-photos').getPublicUrl(objectPath);
  return data.publicUrl;
}
