import { describe, expect, it } from 'vitest';
import { indianPhoneSchema, normalizeIndianPhone, placeOrderSchema } from '@/lib/schemas';

describe('schemas and phone normalization', () => {
  it('normalizes spaces, leading 0, and +91 to 10 digits', () => {
    expect(normalizeIndianPhone(' 98765 43210 ')).toBe('9876543210');
    expect(normalizeIndianPhone('09876543210')).toBe('9876543210');
    expect(normalizeIndianPhone('+91 98765-43210')).toBe('9876543210');
    expect(indianPhoneSchema.parse('+91 82089 06124')).toBe('8208906124');
    expect(indianPhoneSchema.parse('090110 88453')).toBe('9011088453');
  });

  it('rejects invalid phone numbers', () => {
    expect(indianPhoneSchema.safeParse('1234567890').success).toBe(false);
    expect(indianPhoneSchema.safeParse('98765').success).toBe(false);
  });

  it('validates dine-in vs pickup/delivery orders', () => {
    const line = {
      item: '11111111-1111-4111-8111-111111111111',
      variant: '22222222-2222-4222-8222-222222222222',
      addons: [],
      qty: 1,
    };
    const dineIn = placeOrderSchema.safeParse({
      cafeSlug: 'bombay',
      idemKey: '33333333-3333-4333-8333-333333333333',
      mode: 'dine_in',
      pay: 'counter',
      table: 4,
      tableSig: '0123456789abcdef',
      lines: [line],
    });
    expect(dineIn.success).toBe(true);

    const badPickup = placeOrderSchema.safeParse({
      cafeSlug: 'bombay',
      idemKey: '33333333-3333-4333-8333-333333333333',
      mode: 'pickup',
      pay: 'upi',
      name: '',
      phone: '123',
      lines: [line],
    });
    expect(badPickup.success).toBe(false);
  });
});
