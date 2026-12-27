import { t } from '@/lib/i18n';
import { getFullEnv } from '@/server/env';
import { getCafeSettings } from '@/server/owner';
import { requireStaffPage } from '@/server/staff-page';
import { signTableToken } from '@/server/table-sig';
import { SettingsManager } from '@/components/staff/SettingsManager';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffSettingsPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'owner');
  if (!auth.ok) {
    return (
      <main className="p-6 text-[#fff7ee]">
        <p>{t(auth.lang, 'Your role cannot open this.')}</p>
      </main>
    );
  }

  const [settings, env] = await Promise.all([
    getCafeSettings(cafe),
    Promise.resolve(getFullEnv()),
  ]);

  const signedTableUrls = Array.from(
    { length: settings.tableCount },
    (_, idx) => {
      const table = idx + 1;
      const sig = signTableToken(cafe, table, settings.tableSecret);
      return {
        table,
        url: `${env.NEXT_PUBLIC_SITE_URL}/${cafe}?table=${table}&sig=${sig}`,
      };
    }
  );

  const keys = [
    'Settings',
    'Take orders',
    'Offer delivery',
    'Table',
    'Table {n}',
    'Delivery fee',
    'Save',
    'Saved',
    'Try again',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="settings">
      <SettingsManager
        cafeSlug={cafe}
        siteUrl={env.NEXT_PUBLIC_SITE_URL}
        initial={settings}
        signedTableUrls={signedTableUrls}
        labels={labels}
      />
    </StaffShell>
  );
}
