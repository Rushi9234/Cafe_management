import { t } from '@/lib/i18n';
import { getSupabaseAdmin } from '@/server/db';
import { getCafeMenu } from '@/server/menu';
import { requireStaffPage } from '@/server/staff-page';
import { MenuEditor } from '@/components/staff/MenuEditor';
import { StaffShell } from '@/components/staff/StaffShell';
import type { CafeSlug } from '@/themes/types';

export const dynamic = 'force-dynamic';

export default async function StaffMenuPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'manager');
  if (!auth.ok) {
    return (
      <main className="p-6 text-[#fff7ee]">
        <p>{t(auth.lang, 'Your role cannot open this.')}</p>
      </main>
    );
  }

  const [menu, { data: cats }] = await Promise.all([
    getCafeMenu(cafe as CafeSlug),
    getSupabaseAdmin()
      .from('categories')
      .select('id, name')
      .eq('cafe_id', auth.staff.cafeId)
      .order('sort', { ascending: true }),
  ]);

  const keys = [
    'Prices and photos',
    'Add item',
    'Name',
    'Price',
    'Category',
    'Change photo',
    'Description',
    'Delete item',
    'Item deleted',
    'Save',
    'Saved',
    'Undo',
    'Enter a name and a price.',
    'Try again',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="menu">
      <MenuEditor
        cafeSlug={cafe}
        lang={auth.lang}
        categories={cats ?? []}
        initialItems={menu.items}
        labels={labels}
      />
    </StaffShell>
  );
}
