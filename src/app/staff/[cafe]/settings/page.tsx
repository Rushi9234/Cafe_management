import { t } from '@/lib/i18n';
import { getFullEnv } from '@/server/env';
import { getCafeSettings } from '@/server/owner';
import { requireStaffPage } from '@/server/staff-page';
import { signTableToken } from '@/server/table-sig';
import { SettingsManager } from '@/components/staff/SettingsManager';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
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
    return <StaffAccessFallback auth={auth} />;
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
    'Storefront & Branding',
    'Tagline',
    'Phone',
    'Address',
    'Instagram URL',
    'Map latitude',
    'Map longitude',
    'Special banner',
    'Banner message',
    'Show banner on storefront',
    'Printable Table QR Cards',
    'Download QR',
    'Print A4',
    'Scan to order at this table',
    'Two-factor security',
    'Enabled',
    'Not enabled',
    'Enable 2FA',
    'Scan with Google Authenticator or Authy',
    'Manual key',
    'Enter 6-digit code',
    'Confirm & enable',
    'Remove 2FA',
    '2FA enabled successfully.',
    '2FA removed.',
    'Invalid code. Try again.',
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
