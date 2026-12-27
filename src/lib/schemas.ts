import { z } from 'zod';

export function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  let digits = cleaned;
  if (digits.startsWith('+91')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return digits;
}

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeIndianPhone)
  .refine((val) => /^[6-9][0-9]{9}$/.test(val), {
    message: 'Enter a valid 10-digit Indian mobile number',
  });

export const cafeSlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{2,40}$/, 'Invalid cafe slug');

export const orderModeSchema = z.enum(['dine_in', 'pickup', 'delivery']);
export const payMethodSchema = z.enum(['counter', 'upi']);

export const orderLineSchema = z.object({
  item: z.string().uuid(),
  variant: z.string().uuid(),
  addons: z.array(z.string().uuid()).max(20).default([]),
  qty: z.number().int().min(1).max(20),
});

export const placeOrderSchema = z
  .object({
    cafeSlug: cafeSlugSchema,
    idemKey: z.string().uuid(),
    mode: orderModeSchema,
    pay: payMethodSchema,
    table: z.number().int().min(1).max(200).nullable().optional(),
    tableSig: z.string().trim().optional().default(''),
    name: z.string().trim().max(60).optional().default(''),
    phone: z.string().trim().optional().default(''),
    address: z.string().trim().max(240).optional().default(''),
    note: z.string().trim().max(160).optional().default(''),
    lines: z.array(orderLineSchema).min(1).max(30),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'dine_in') {
      if (data.table == null || !data.tableSig) {
        ctx.addIssue({
          code: 'custom',
          path: ['table'],
          message: 'Scan the QR on your table',
        });
      }
      return;
    }

    if (data.name.trim().length < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: 'Enter your name.',
      });
    }

    const phoneResult = indianPhoneSchema.safeParse(data.phone);
    if (!phoneResult.success) {
      ctx.addIssue({
        code: 'custom',
        path: ['phone'],
        message: phoneResult.error.issues[0]?.message ?? 'Enter a valid phone.',
      });
    }

    if (data.mode === 'delivery' && data.address.trim().length < 8) {
      ctx.addIssue({
        code: 'custom',
        path: ['address'],
        message: 'Enter the address.',
      });
    }
  });

export const bookingSchema = z.object({
  cafeSlug: cafeSlugSchema,
  name: z.string().trim().min(1).max(60),
  phone: indianPhoneSchema,
  at: z.string().datetime(),
  guests: z.number().int().min(1).max(20),
});
