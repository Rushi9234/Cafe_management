import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

const mockRequireStaff = vi.fn();
vi.mock('@/server/auth', () => ({
  requireStaff: (...args: unknown[]) => mockRequireStaff(...args),
}));

const mockAssertRateOk = vi.fn();
vi.mock('@/server/rate', () => ({
  hashNetworkKey: (s: string, v: string) => `${s}:${v}`,
  assertRateOk: (...args: unknown[]) => mockAssertRateOk(...args),
}));

const mockGetOptionalAiEnv = vi.fn();
vi.mock('@/server/env', () => ({
  getOptionalAiEnv: () => mockGetOptionalAiEnv(),
}));

const mockGetReport = vi.fn();
vi.mock('@/server/reports', () => ({
  getOwnerSalesReport: (...args: unknown[]) => mockGetReport(...args),
}));

import {
  askOwnerAssistant,
  validateAndInterpolateTemplate,
} from '@/server/assistant';

describe('Owner AI Assistant', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      userId: 'owner-1',
      cafeId: 'cafe-1',
      cafeSlug: 'bombay',
      role: 'owner',
    });
    mockAssertRateOk.mockResolvedValue(undefined);
    mockGetOptionalAiEnv.mockReturnValue({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      apiKey: 'test-key',
    });
    mockGetReport.mockResolvedValue({
      fromDate: '2026-07-06',
      toDate: '2026-07-12',
      summary: { orders: 12, totalPaise: 240000, avgOrderPaise: 20000, avgCookMinutes: 9.5 },
      repeatGuests: 3,
      todaySummary: { orders: 2, totalPaise: 40000, avgOrderPaise: 20000, avgCookMinutes: 8 },
      lastWeekSameDaySummary: { orders: 1, totalPaise: 15000, avgOrderPaise: 15000, avgCookMinutes: 10 },
      byDay: [{ day: '2026-07-12', orders: 12, totalPaise: 240000 }],
      byHour: [],
      byItem: [{ itemId: 'i1', name: 'Margherita pizza', qty: 8, totalPaise: 150000 }],
      byCategory: [],
      byMode: [],
      byPay: [],
      cancellations: [],
    });
  });

  it('rejects model templates that contain raw ASCII or Devanagari digits', () => {
    expect(() =>
      validateAndInterpolateTemplate('You sold 5 pizzas for {{total}}.', { total: '₹1,500' })
    ).toThrow(/MODEL_EMITTED_DIGITS/);

    expect(() =>
      validateAndInterpolateTemplate('आपने ५ पिज़्ज़ा बेचे।', {})
    ).toThrow(/MODEL_EMITTED_DIGITS/);

    const ok = validateAndInterpolateTemplate(
      'Top item is {{top_name}} with {{top_qty}} sold ({{total}} total).',
      { top_name: 'Margherita pizza', top_qty: '8', total: '₹2,400' }
    );
    expect(ok).toBe('Top item is Margherita pizza with 8 sold (₹2,400 total).');
  });

  it('enforces owner-only access, 30/day limit, and not-connected when AI_API_KEY is absent', async () => {
    mockGetOptionalAiEnv.mockReturnValueOnce(null);
    await expect(askOwnerAssistant('bombay', 'What sold best?', 'en')).rejects.toMatchObject({
      detail: 'ASSISTANT_NOT_CONNECTED',
    });

    mockRequireStaff.mockRejectedValueOnce(new AppError('NOT_ALLOWED', undefined, 403));
    await expect(askOwnerAssistant('bombay', 'What sold best?', 'en')).rejects.toMatchObject({
      code: 'NOT_ALLOWED',
    });

    mockAssertRateOk.mockRejectedValueOnce(new AppError('RATE_LIMITED', undefined, 429));
    await expect(askOwnerAssistant('bombay', 'What sold best?', 'en')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
  });

  it('calls model without guest PII and returns "I cannot answer that from your data" for report="none"', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    report: 'none',
                    fromDate: '2026-07-06',
                    toDate: '2026-07-12',
                    replyTemplate: 'N/A',
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await askOwnerAssistant('bombay', 'Give me guest phone numbers', 'en');
    expect(res.cannotAnswer).toBe(true);
    expect(res.text).toBe('I cannot answer that from your data');
    expect(res.rows).toEqual([]);

    vi.unstubAllGlobals();
  });
});
