import { t } from '@/lib/i18n';
import { getKitchenBoard } from '@/server/staff-ops';
import { requireStaffPage } from '@/server/staff-page';
import { KitchenBoard } from '@/components/staff/KitchenBoard';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffOrdersPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'kitchen');
  if (!auth.ok) {
    return <StaffAccessFallback auth={auth} />;
  }

  const orders = await getKitchenBoard(cafe);
  const keys = [
    'Live orders',
    'Turn on sound',
    'Sound on',
    'Offline, last updated {t}',
    'New',
    'Cooking',
    'Ready',
    'No orders here.',
    'Token',
    'Table',
    '{n} min',
    'Start cooking',
    'Mark ready',
    'Hand over',
    'Reject',
    'Reason',
    'Close',
    'Mark paid',
    'Paid',
    'Already moved',
    'Try again',
    'Check your UPI app before marking paid.',
    '4-digit code',
    'Override reason',
    'Wrong code',
    'Too many attempts. Try again later.',
    'Print KOT',
    'Kitchen Ticket',
    'Paper width',
    'Print ticket',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="orders">
      <KitchenBoard
        cafeSlug={cafe}
        role={auth.staff.role}
        lang={auth.lang}
        initialOrders={orders}
        labels={labels}
      />
    </StaffShell>
  );
}
