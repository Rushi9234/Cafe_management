import { t } from '@/lib/i18n';
import { getTeamAndAudit } from '@/server/owner';
import { requireStaffPage } from '@/server/staff-page';
import { StaffShell } from '@/components/staff/StaffShell';
import { TeamManager } from '@/components/staff/TeamManager';

export const dynamic = 'force-dynamic';

export default async function StaffTeamPage({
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

  const { staff, audit } = await getTeamAndAudit(cafe);
  const keys = [
    'Team',
    'Name',
    'Email',
    'Kitchen',
    'Manager',
    'Owner',
    'Save',
    'Saved',
    'On',
    'Off',
    'Change log',
    'No changes yet.',
    'Try again',
  ];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="team">
      <TeamManager
        cafeSlug={cafe}
        initialStaff={staff}
        initialAudit={audit}
        labels={labels}
      />
    </StaffShell>
  );
}
