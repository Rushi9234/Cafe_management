import { describe, expect, it } from 'vitest';
import { currentIstTime, formatIstDate, isCafeOpenAt, todayIstDate } from '@/lib/dates';

describe('Asia/Kolkata date helpers', () => {
  it('uses IST date even when UTC is on the previous day', () => {
    // 2026-07-12T19:00:00Z is 2026-07-13 00:30:00 IST
    const utcLate = new Date('2026-07-12T19:00:00.000Z');
    expect(todayIstDate(utcLate)).toBe('2026-07-13');
    expect(currentIstTime(utcLate)).toBe('00:30:00');
  });

  it('formats dates in en, hi, mr with Latin numerals', () => {
    const d = new Date('2026-07-12T12:30:00.000Z');
    expect(formatIstDate(d, 'en')).toContain('2026');
    expect(formatIstDate(d, 'hi')).toMatch(/[0-9]/);
    expect(formatIstDate(d, 'mr')).toMatch(/[0-9]/);
  });

  it('checks opening hours including midnight wrap-around', () => {
    // 17:59:59 IST = 12:29:59Z, 18:00:00 IST = 12:30:00Z, 23:00:00 IST = 17:30:00Z
    expect(isCafeOpenAt('18:00:00', '23:00:00', true, new Date('2026-07-12T12:29:59Z'))).toBe(false);
    expect(isCafeOpenAt('18:00:00', '23:00:00', true, new Date('2026-07-12T12:30:00Z'))).toBe(true);
    expect(isCafeOpenAt('18:00:00', '23:00:00', true, new Date('2026-07-12T17:30:00Z'))).toBe(false);
    expect(isCafeOpenAt('18:00:00', '23:00:00', false, new Date('2026-07-12T13:00:00Z'))).toBe(false);

    // Past midnight: 18:00 to 01:00 IST (00:30 IST = 19:00Z previous UTC day)
    expect(isCafeOpenAt('18:00:00', '01:00:00', true, new Date('2026-07-12T19:00:00Z'))).toBe(true);
    expect(isCafeOpenAt('18:00:00', '01:00:00', true, new Date('2026-07-12T19:30:00Z'))).toBe(false);
  });
});
