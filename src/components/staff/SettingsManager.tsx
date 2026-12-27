'use client';

import { useState } from 'react';
import {
  rotateTableSecretAction,
  updateCafeSettingsAction,
} from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { Toast } from '@/components/ui/Toast';
import type { CafeSettingsData } from '@/server/owner';

export interface SettingsManagerProps {
  cafeSlug: string;
  siteUrl: string;
  initial: CafeSettingsData;
  signedTableUrls: Array<{ table: number; url: string }>;
  labels: Record<string, string>;
}

export function SettingsManager({
  cafeSlug,
  initial,
  signedTableUrls,
  labels,
}: SettingsManagerProps) {
  const [takingOrders, setTakingOrders] = useState(initial.takingOrders);
  const [deliveryOn, setDeliveryOn] = useState(initial.deliveryOn);
  const [opens, setOpens] = useState(initial.opens.slice(0, 5));
  const [closes, setCloses] = useState(initial.closes.slice(0, 5));
  const [closedWeekday, setClosedWeekday] = useState<string>(
    initial.closedWeekday == null ? '' : String(initial.closedWeekday)
  );
  const [tableCount, setTableCount] = useState(String(initial.tableCount));
  const [deliveryFeeRupees, setDeliveryFeeRupees] = useState(
    String(Math.round(initial.deliveryFeePaise / 100))
  );
  const [minDeliveryRupees, setMinDeliveryRupees] = useState(
    String(Math.round(initial.minDeliveryPaise / 100))
  );
  const [upiId, setUpiId] = useState(initial.upiId);
  const [fssai, setFssai] = useState(initial.fssai);
  const [toast, setToast] = useState<string | null>(null);

  const handleSave = async () => {
    const res = await updateCafeSettingsAction(cafeSlug, {
      opens,
      closes,
      closedWeekday: closedWeekday === '' ? null : Number(closedWeekday),
      tableCount: Number(tableCount),
      takingOrders,
      deliveryOn,
      deliveryFeePaise: Math.max(0, Math.round(Number(deliveryFeeRupees) * 100)),
      minDeliveryPaise: Math.max(0, Math.round(Number(minDeliveryRupees) * 100)),
      upiId,
      fssai,
    });
    setToast(res.ok ? labels.Saved : labels['Try again']);
  };

  const handleRotate = async () => {
    const res = await rotateTableSecretAction(cafeSlug);
    setToast(res.ok ? labels.Saved : labels['Try again']);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{labels.Settings}</h1>

      <Card className="space-y-4 bg-[#211a16] border-[#43362e]">
        <div className="flex items-center justify-between">
          <span className="font-semibold">{labels['Take orders']}</span>
          <Switch
            checked={takingOrders}
            label={labels['Take orders']}
            onChange={setTakingOrders}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="font-semibold">{labels['Offer delivery']}</span>
          <Switch
            checked={deliveryOn}
            label={labels['Offer delivery']}
            onChange={setDeliveryOn}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm font-semibold">
            Opens
            <input
              type="time"
              value={opens}
              onChange={(e) => setOpens(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            Closes
            <input
              type="time"
              value={closes}
              onChange={(e) => setCloses(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            Weekly off
            <select
              value={closedWeekday}
              onChange={(e) => setClosedWeekday(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            >
              <option value="">None</option>
              <option value="0">Sunday</option>
              <option value="1">Monday</option>
              <option value="2">Tuesday</option>
              <option value="3">Wednesday</option>
              <option value="4">Thursday</option>
              <option value="5">Friday</option>
              <option value="6">Saturday</option>
            </select>
          </label>
          <label className="text-sm font-semibold">
            {labels.Table} count
            <input
              type="number"
              min={0}
              max={200}
              value={tableCount}
              onChange={(e) => setTableCount(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            {labels['Delivery fee']} (₹)
            <input
              type="number"
              min={0}
              value={deliveryFeeRupees}
              onChange={(e) => setDeliveryFeeRupees(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            Min delivery (₹)
            <input
              type="number"
              min={0}
              value={minDeliveryRupees}
              onChange={(e) => setMinDeliveryRupees(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            UPI ID
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
          <label className="text-sm font-semibold">
            FSSAI
            <input
              type="text"
              value={fssai}
              onChange={(e) => setFssai(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="accent" onClick={handleSave}>
            {labels.Save}
          </Button>
          <Button variant="danger" onClick={handleRotate}>
            Replace table QR links
          </Button>
        </div>
      </Card>

      <Card className="space-y-3 bg-[#211a16] border-[#43362e] print:bg-white print:text-black">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Printable A4 Table Links</h2>
          <Button variant="ghost" onClick={() => window.print()}>
            Print A4
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {signedTableUrls.map((t) => (
            <div
              key={t.table}
              className="rounded-xl border border-[#43362e] p-3 text-center text-xs break-all"
            >
              <div className="text-base font-bold">
                {labels['Table {n}'].replace('{n}', String(t.table))}
              </div>
              <div className="mt-1 text-[#cdbcae] print:text-black">{t.url}</div>
            </div>
          ))}
        </div>
      </Card>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
