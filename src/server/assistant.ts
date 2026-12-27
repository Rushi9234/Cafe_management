import 'server-only';
import { z } from 'zod';
import { todayIstDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import { requireStaff } from './auth';
import { getOptionalAiEnv, type OptionalAiEnv } from './env';
import { assertRateOk, hashNetworkKey } from './rate';
import { getOwnerSalesReport, type SalesReport } from './reports';

export const REPORT_TOOLS = [
  'sales_summary',
  'sales_by_day',
  'sales_by_hour',
  'best_sellers',
  'sales_by_category',
  'sales_by_mode',
  'sales_by_pay',
  'cancellations_report',
  'repeat_guests_count',
  'none',
] as const;

export type ReportTool = (typeof REPORT_TOOLS)[number];

const modelPlanSchema = z.object({
  report: z.enum(REPORT_TOOLS),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  replyTemplate: z.string().trim().min(1).max(600),
});

export interface AssistantTableRow {
  label: string;
  count: string;
  amount: string;
}

export interface AssistantAnswer {
  connected: true;
  cannotAnswer: boolean;
  reportUsed: ReportTool;
  fromDate: string;
  toDate: string;
  text: string;
  rows: AssistantTableRow[];
}

/**
 * Rejects any model template that contains its own digits (ASCII or Devanagari)
 * outside {{placeholder}} tokens, then substitutes server-formatted numbers.
 */
export function validateAndInterpolateTemplate(
  template: string,
  placeholders: Record<string, string>
): string {
  const withoutTokens = template.replace(/\{\{[a-z0-9_]+\}\}/gi, '');
  if (/[0-9\u0966-\u096F]/.test(withoutTokens)) {
    throw new AppError('BAD_INPUT', 'MODEL_EMITTED_DIGITS', 422);
  }

  return template.replace(/\{\{([a-z0-9_]+)\}\}/gi, (_, key: string) => {
    return placeholders[key] ?? '';
  });
}

function buildPlaceholdersAndRows(
  reportName: ReportTool,
  report: SalesReport,
  lang: Lang
): { placeholders: Record<string, string>; rows: AssistantTableRow[] } {
  const top = report.byItem[0];
  const placeholders: Record<string, string> = {
    total: formatPaise(report.summary.totalPaise, lang),
    orders: String(report.summary.orders),
    avg_order: formatPaise(report.summary.avgOrderPaise, lang),
    avg_cook_minutes: String(report.summary.avgCookMinutes),
    repeat_guests: String(report.repeatGuests),
    top_name: top?.name ?? '-',
    top_qty: String(top?.qty ?? 0),
    top_total: formatPaise(top?.totalPaise ?? 0, lang),
    from_date: report.fromDate,
    to_date: report.toDate,
  };

  let rows: AssistantTableRow[] = [];
  switch (reportName) {
    case 'best_sellers':
      rows = report.byItem.slice(0, 8).map((i) => ({
        label: i.name,
        count: String(i.qty),
        amount: formatPaise(i.totalPaise, lang),
      }));
      break;
    case 'sales_by_day':
      rows = report.byDay.map((d) => ({
        label: d.day,
        count: String(d.orders),
        amount: formatPaise(d.totalPaise, lang),
      }));
      break;
    case 'sales_by_hour':
      rows = report.byHour.map((h) => ({
        label: `${String(h.hour).padStart(2, '0')}:00`,
        count: String(h.orders),
        amount: formatPaise(h.totalPaise, lang),
      }));
      break;
    case 'sales_by_category':
      rows = report.byCategory.map((c) => ({
        label: c.category,
        count: String(c.qty),
        amount: formatPaise(c.totalPaise, lang),
      }));
      break;
    case 'sales_by_mode':
      rows = report.byMode.map((m) => ({
        label: m.mode,
        count: String(m.orders),
        amount: formatPaise(m.totalPaise, lang),
      }));
      break;
    case 'sales_by_pay':
      rows = report.byPay.map((p) => ({
        label: p.pay,
        count: String(p.orders),
        amount: formatPaise(p.totalPaise, lang),
      }));
      break;
    case 'cancellations_report':
      rows = report.cancellations.map((c) => ({
        label: `${c.reason} (${c.staffName})`,
        count: String(c.orders),
        amount: formatPaise(c.totalPaise, lang),
      }));
      break;
    case 'repeat_guests_count':
      rows = [{ label: 'Repeat guests', count: String(report.repeatGuests), amount: '-' }];
      break;
    case 'sales_summary':
    default:
      rows = [
        {
          label: `${report.fromDate} → ${report.toDate}`,
          count: String(report.summary.orders),
          amount: formatPaise(report.summary.totalPaise, lang),
        },
      ];
      break;
  }

  return { placeholders, rows };
}

async function callModel(
  ai: OptionalAiEnv,
  question: string,
  todayIst: string,
  lang: Lang
): Promise<unknown> {
  const systemPrompt = [
    'You are a read-only cafe analytics router. Never write SQL or invent numbers.',
    `Today in India (Asia/Kolkata) is ${todayIst}. Target reply language: ${lang}.`,
    `Pick ONE report from: ${REPORT_TOOLS.join(', ')}.`,
    'If the question cannot be answered by those reports (e.g. asks for guest phones/names, another cafe, or changing data), pick report="none".',
    'Return strict JSON: {"report":"...","fromDate":"YYYY-MM-DD","toDate":"YYYY-MM-DD","replyTemplate":"..."}',
    'CRITICAL: replyTemplate MUST NOT contain ANY digits (0-9). Use placeholders only: {{total}}, {{orders}}, {{avg_order}}, {{avg_cook_minutes}}, {{repeat_guests}}, {{top_name}}, {{top_qty}}, {{top_total}}.',
  ].join('\n');

  const signal = AbortSignal.timeout(10_000);

  if (ai.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ai.apiKey}`,
      },
      body: JSON.stringify({
        model: ai.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question },
        ],
      }),
    });
    if (!res.ok) throw new AppError('UNKNOWN', 'AI_HTTP_ERROR', 502);
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return JSON.parse(json.choices?.[0]?.message?.content ?? '{}');
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ai.model)}:generateContent`,
    {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': ai.apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nQuestion: ${question}` }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
  if (!res.ok) throw new AppError('UNKNOWN', 'AI_HTTP_ERROR', 502);
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}');
}

export async function askOwnerAssistant(
  cafeSlug: string,
  questionInput: string,
  lang: Lang
): Promise<AssistantAnswer> {
  const staff = await requireStaff(cafeSlug, 'owner');
  const ai = getOptionalAiEnv();
  if (!ai) {
    throw new AppError('NOT_FOUND', 'ASSISTANT_NOT_CONNECTED', 503);
  }

  const question = z.string().trim().min(2).max(300).parse(questionInput);

  // 30 questions per owner per day
  await assertRateOk(
    hashNetworkKey('ai_owner', `${staff.cafeId}:${staff.userId}`),
    30,
    86400
  );

  const today = todayIstDate();
  const rawPlan = await callModel(ai, question, today, lang);
  const parsed = modelPlanSchema.safeParse(rawPlan);
  if (!parsed.success || parsed.data.report === 'none') {
    return {
      connected: true,
      cannotAnswer: true,
      reportUsed: 'none',
      fromDate: today,
      toDate: today,
      text: t(lang, 'I cannot answer that from your data'),
      rows: [],
    };
  }

  const plan = parsed.data;
  const fromDate = plan.fromDate <= plan.toDate ? plan.fromDate : plan.toDate;
  const toDate = plan.fromDate <= plan.toDate ? plan.toDate : plan.fromDate;

  const report = await getOwnerSalesReport(cafeSlug, fromDate, toDate);
  const { placeholders, rows } = buildPlaceholdersAndRows(plan.report, report, lang);
  const text = validateAndInterpolateTemplate(plan.replyTemplate, placeholders);

  return {
    connected: true,
    cannotAnswer: false,
    reportUsed: plan.report,
    fromDate,
    toDate,
    text,
    rows,
  };
}
