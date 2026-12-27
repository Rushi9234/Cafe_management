import { describe, expect, it } from 'vitest';
import { addPaise, formatPaise, multiplyPaise, rupeesToPaise } from '@/lib/money';

describe('money helpers (paise)', () => {
  it('converts rupees to integer paise', () => {
    expect(rupeesToPaise(99)).toBe(9900);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(0)).toBe(0);
  });

  it('rejects non-integer paise in arithmetic', () => {
    expect(() => addPaise(100, 1.5)).toThrow();
    expect(() => multiplyPaise(99.5, 2)).toThrow();
  });

  it('adds and multiplies integer paise accurately', () => {
    expect(addPaise(9900, 3000, 1500)).toBe(14400);
    expect(multiplyPaise(9900, 3)).toBe(29700);
  });

  it('formats whole rupees and fractional paise cleanly', () => {
    expect(formatPaise(9900, 'en')).toBe('₹99');
    expect(formatPaise(9950, 'en')).toBe('₹99.50');
    expect(formatPaise(100000, 'hi')).toBe('₹1,000');
  });
});
