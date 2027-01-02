import { t } from '@/lib/i18n';
import { getFreshStaffMenu } from '@/server/staff-menu';
import { requireStaffPage } from '@/server/staff-page';
import { MenuEditor } from '@/components/staff/MenuEditor';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffMenuPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'manager');
  if (!auth.ok) {
    return <StaffAccessFallback auth={auth} />;
  }

  const menu = await getFreshStaffMenu(cafe);

  const keys = [
    'Prices and photos',
    'Add item',
    'Name',
    'Price',
    'Category',
    'Change photo',
    'Remove photo',
    'Description',
    'Delete item',
    'Item deleted',
    'Save',
    'Saved',
    'Undo',
    'Enter a name and a price.',
    'Try again',
    'Edit',
    'Cancel',
    'Sold out',
    'Best seller',
    'Special',
    'Veg',
    'Jain',
    'Egg',
    'Nuts',
    'Milk',
    'Yes',
    'No',
    'Not known',
    'Deleted dishes',
    'Restore',
    'Preview as guest',
    'Sizes',
    'Add-ons',
    'Categories',
    'Search',
    'All',
    'This dish was changed by someone else. Reload and try again.',
    'Move or delete items in this category first.',
    'Confirm delete?',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="menu">
      <MenuEditor
        cafeSlug={cafe}
        lang={auth.lang}
        categories={menu.categories}
        initialItems={menu.items}
        labels={labels}
      />
    </StaffShell>
  );
}

