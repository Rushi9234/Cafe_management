import { t } from '@/lib/i18n';
import { getCafeBookings } from '@/server/staff-ops';
import { requireStaffPage } from '@/server/staff-page';
import { BookingsManager } from '@/components/staff/BookingsManager';
import { StaffAccessFallback } from '@/components/staff/StaffAccessFallback';
import { StaffShell } from '@/components/staff/StaffShell';

export const dynamic = 'force-dynamic';

export default async function StaffBookingsPage({
  params,
}: {
  params: Promise<{ cafe: string }>;
}) {
  const { cafe } = await params;
  const auth = await requireStaffPage(cafe, 'manager');
  if (!auth.ok) {
    return <StaffAccessFallback auth={auth} />;
  }

  const bookings = await getCafeBookings(cafe);
  const keys = ['Table bookings', 'Guests', 'Confirm', 'Decline'];
  const labels: Record<string, string> = {};
  for (const k of keys) labels[k] = t(auth.lang, k);

  return (
    <StaffShell staff={auth.staff} lang={auth.lang} active="bookings">
      <BookingsManager
        cafeSlug={cafe}
        lang={auth.lang}
        initialBookings={bookings}
        labels={labels}
      />
    </StaffShell>
  );
}
