import { describe, expect, it } from 'vitest';
import { encodeQrMatrix, encodeQrToSvg } from '@/lib/qr';

describe('zero-dependency QR code generator', () => {
  it('encodes short and signed table URLs into valid square QR matrices', () => {
    const shortMatrix = encodeQrMatrix('https://cafe.example/bombay?table=1');
    expect(shortMatrix.length).toBeGreaterThanOrEqual(21);
    expect(shortMatrix.length).toBe(shortMatrix[0].length);

    // Top-left finder pattern center (3,3) is dark, ring (1,1) is light, border (0,0) is dark
    expect(shortMatrix[0][0]).toBe(true);
    expect(shortMatrix[1][1]).toBe(false);
    expect(shortMatrix[3][3]).toBe(true);

    const signedUrl =
      'https://cafe-management-kohl.vercel.app/bombay?table=12&sig=a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
    const svg = encodeQrToSvg(signedUrl);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain('viewBox=');
    expect(svg).toContain('<path d="');
    expect(svg.endsWith('</svg>')).toBe(true);
  });

  it('produces deterministic output for identical payloads', () => {
    const url = 'https://cafe.example/mauli?table=4&sig=deadbeef';
    expect(encodeQrToSvg(url)).toBe(encodeQrToSvg(url));
  });
});
