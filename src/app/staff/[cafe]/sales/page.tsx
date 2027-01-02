import { todayIstDate } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { getOptionalAiEnv } from '@/server/env';
import { getOwnerSalesReport, shiftIstDate, validateSalesRange } from '@/server/reports';
import { getOwnerSuggestions } from '@/server/suggestions';
import { requireStaffPage } from '@/server/staff-page';
import { OwnerAssistant } from '@/components/staff/OwnerAssistant';
import { SalesDashboard } from '@/components/staff/SalesDashboard';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { SuggestionsCard } from '@/components/staff/SuggestionsCard';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffSalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ cafe: string }>;
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const [{ cafe }, sp] = await Promise.all([params, searchParams]);
  const auth = await requireStaffPage(cafe, 'owner');
  if (!auth.ok) {
    return <StaffAccessFallback auth={auth} />;
  }

  const today = todayIstDate();
  let range: 'today' | '7d' | '30d' | 'custom' = 'today';
  let fromDate = today;
  let toDate = today;

  if (sp.range === 'custom' && sp.from && sp.to) {
    try {
      validateSalesRange(sp.from, sp.to);
      range = 'custom';
      fromDate = sp.from;
      toDate = sp.to;
    } catch {
      range = '7d';
      fromDate = shiftIstDate(today, -6);
    }
  } else if (sp.range === '30d') {
    range = '30d';
    fromDate = shiftIstDate(today, -29);
  } else if (sp.range === '7d') {
    range = '7d';
    fromDate = shiftIstDate(today, -6);
  }

  const [report, suggestions] = await Promise.all([
    getOwnerSalesReport(cafe, fromDate, toDate),
    getOwnerSuggestions(cafe),
  ]);
  const aiConnected = getOptionalAiEnv() !== null;

  const keys = [
    'Sales',
    'Sales today',
    'Last 7 days',
    'Last 30 days',
    'No orders yet',
    'Total',
    'orders',
    'average order',
    'Best sellers today',
    'Excel',
    'Custom',
    'From',
    'To',
    'Apply',
    'Total ordered',
    'Total paid',
    'Avg cook time',
    'Repeat guests',
    'min',
    'Previous period',
    'No earlier data',
    'Today vs same weekday last week',
    'Today',
    'Last week',
    'Sales by day',
    'Sales by week',
    'By hour (IST)',
    'By category',
    'By order type',
    'By payment type',
    'Cancelled orders',
    'paid',
    'Show as table',
    'Show as chart',
    'Sample data',
    'Period comparison',
    'High demand',
    'Low demand',
    'Top sellers',
    'Slow movers',
    'Sold',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="sales">
      <div className="space-y-6">
        <OwnerAssistant
          cafeSlug={cafe}
          lang={auth.lang}
          connected={aiConnected}
          labels={{
            title: t(auth.lang, 'Ask your data'),
            notConnected: t(auth.lang, 'Assistant not connected'),
            placeholder: t(auth.lang, 'What sold best this week?'),
            ask: t(auth.lang, 'Ask'),
            tryAgain: t(auth.lang, 'Try again'),
          }}
        />
        <SuggestionsCard
          result={suggestions}
          labels={{
            title: t(auth.lang, 'Suggestions'),
            notEnough: t(auth.lang, 'Not enough orders yet'),
            needThreshold: t(auth.lang, 'Need at least 30 orders over 14 days'),
          }}
        />
        <SalesDashboard
          cafeSlug={cafe}
          lang={auth.lang}
          range={range}
          report={report}
          labels={labels}
        />
      </div>
    </StaffShell>
  );
}
