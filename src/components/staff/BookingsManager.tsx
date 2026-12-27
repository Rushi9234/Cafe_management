'use client';

import { useState } from 'react';
import { setBookingStatusAction } from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatIstDate, formatIstTime } from '@/lib/dates';
import type { Lang } from '@/lib/i18n';
import type { StaffBookingRow } from '@/server/staff-ops';

export interface BookingsManagerProps {
  cafeSlug: string;
  lang: Lang;
  initialBookings: StaffBookingRow[];
  labels: Record<string, string>;
}

export function BookingsManager({
  cafeSlug,
  lang,
  initialBookings,
  labels,
}: BookingsManagerProps) {
  const [rows, setRows] = useState<StaffBookingRow[]>(initialBookings);

  const decide = async (id: string, status: 'confirmed' | 'declined') => {
    const res = await setBookingStatusAction(cafeSlug, id, status);
    if (res.ok) {
      setRows((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{labels['Table bookings']}</h1>
      <div className="space-y-3">
        {rows.map((b) => (
          <Card
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-3 bg-[#211a16] border-[#43362e]"
          >
            <div>
              <p className="font-semibold">
                {b.guestName} · {b.guests} {labels.Guests}
              </p>
              <p className="text-sm text-[#cdbcae]">
                {formatIstDate(b.at, lang)} {formatIstTime(b.at, lang)} · {b.guestPhone}
              </p>
            </div>

            {b.status === 'asked' ? (
              <div className="flex gap-2">
                <Button variant="accent" onClick={() => decide(b.id, 'confirmed')}>
                  {labels.Confirm}
                </Button>
                <Button variant="danger" onClick={() => decide(b.id, 'declined')}>
                  {labels.Decline}
                </Button>
              </div>
            ) : (
              <span className="rounded-lg bg-[#33281f] px-3 py-1 text-xs font-bold uppercase">
                {b.status}
              </span>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
