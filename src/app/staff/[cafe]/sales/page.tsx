import { todayIstDate } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { getOptionalAiEnv } from '@/server/env';
import { getOwnerSalesReport, shiftIstDate } from '@/server/reports';
import { requireStaffPage } from '@/server/staff-page';
import { OwnerAssistant } from '@/components/staff/OwnerAssistant';
import { SalesDashboard } from '@/components/staff/SalesDashboard';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffSalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ cafe: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const [{ cafe }, sp] = await Promise.all([params, searchParams]);
  const auth = await requireStaffPage(cafe, 'owner');
  if (!auth.ok) {
    return (
      <main className="p-6 text-[#fff7ee]">
        <p>{t(auth.lang, 'Your role cannot open this.')}</p>
      </main>
    );
  }

  const range: 'today' | '7d' | '30d' =
    sp.range === '7d' || sp.range === '30d' ? sp.range : 'today';
  const today = todayIstDate();
  const fromDate =
    range === '30d'
      ? shiftIstDate(today, -29)
      : range === '7d'
        ? shiftIstDate(today, -6)
        : today;

  const report = await getOwnerSalesReport(cafe, fromDate, today);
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
