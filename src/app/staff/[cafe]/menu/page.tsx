import { t } from '@/lib/i18n';
import { requireStaffPage } from '@/server/staff-page';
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
    return (
      <main className="p-6 text-[#fff7ee]">
        <p>{t(auth.lang, 'Your role cannot open this.')}</p>
      </main>
    );
  }

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="menu">
      <h1 className="text-2xl font-bold">{t(auth.lang, 'Prices and photos')}</h1>
    </StaffShell>
  );
}
