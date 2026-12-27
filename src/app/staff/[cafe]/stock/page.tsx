import { t } from '@/lib/i18n';
import { getCafeMenu } from '@/server/menu';
import { requireStaffPage } from '@/server/staff-page';
import { StaffShell } from '@/components/staff/StaffShell';
import { StockManager } from '@/components/staff/StockManager';
import type { CafeSlug } from '@/themes/types';

export const dynamic = 'force-dynamic';

export default async function StaffStockPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'kitchen');
  if (!auth.ok) {
    return (
      <main className="p-6 text-[#fff7ee]">
        <p>{t(auth.lang, 'Your role cannot open this.')}</p>
      </main>
    );
  }

  const menu = await getCafeMenu(cafe as CafeSlug);
  const items = menu.items.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    soldOut: i.soldOut,
  }));

  const keys = [
    'Stock',
    'Tap an item when it runs out. Guests see it at once.',
    'Sold out',
    'On',
    'Saved',
    'Undo',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="stock">
      <StockManager cafeSlug={cafe} initialItems={items} labels={labels} />
    </StaffShell>
  );
}
