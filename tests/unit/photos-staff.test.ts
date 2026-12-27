import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

const mockRequireStaff = vi.fn();
vi.mock('@/server/auth', () => ({
  requireStaff: (...args: unknown[]) => mockRequireStaff(...args),
}));

const mockRpc = vi.fn();
const mockMaybeSingle = vi.fn();
vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }),
  }),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

import { validateAndProcessPhoto } from '@/server/photos';
import {
  markOrderPaid,
  moveKitchenOrder,
  setVariantPrice,
  toggleItemSoldOut,
  updateBookingStatus,
} from '@/server/staff-ops';

describe('photo sanitization and staff role enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects renamed .exe, SVG with script, and 20 MB files', async () => {
    const exe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00fake-executable');
    await expect(validateAndProcessPhoto(exe)).rejects.toMatchObject({
      code: 'BAD_INPUT',
    });

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await expect(validateAndProcessPhoto(svg)).rejects.toMatchObject({
      code: 'BAD_INPUT',
    });

    const huge = Buffer.alloc(20 * 1024 * 1024, 0xff);
    await expect(validateAndProcessPhoto(huge)).rejects.toMatchObject({
      code: 'BAD_INPUT',
    });
  });

  it('re-encodes valid PNG/JPEG to WebP and strips EXIF metadata', async () => {
    const jpegWithExif = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 255, g: 90, b: 31 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: 'SECRET_GPS_18.67_73.89' } } })
      .toBuffer();

    const cleanWebp = await validateAndProcessPhoto(jpegWithExif);
    const meta = await sharp(cleanWebp).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(cleanWebp.toString('utf8')).not.toContain('SECRET_GPS');
  });

  it('blocks unauthorized roles on staff actions', async () => {
    mockRequireStaff.mockRejectedValue(new AppError('NOT_ALLOWED', undefined, 403));

    await expect(
      moveKitchenOrder('bombay', {
        orderId: '11111111-1111-4111-8111-111111111111',
        from: 'new',
        to: 'cooking',
      })
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' });

    await expect(
      toggleItemSoldOut('bombay', '11111111-1111-4111-8111-111111111111', true)
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' });

    await expect(
      markOrderPaid('bombay', '11111111-1111-4111-8111-111111111111')
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' });

    await expect(
      setVariantPrice('bombay', '11111111-1111-4111-8111-111111111111', 9900)
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' });

    await expect(
      updateBookingStatus('bombay', '11111111-1111-4111-8111-111111111111', 'confirmed')
    ).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  });
});
