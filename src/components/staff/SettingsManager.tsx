'use client';

import { useMemo, useState } from 'react';
import {
  rotateTableSecretAction,
  updateCafeSettingsAction,
} from '@/app/staff/[cafe]/actions';
import { MfaSettingsCard } from '@/components/staff/MfaSettingsCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { Toast } from '@/components/ui/Toast';
import { encodeQrToSvg } from '@/lib/qr';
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
  const [tagline, setTagline] = useState(initial.tagline);
  const [address, setAddress] = useState(initial.address);
  const [phone, setPhone] = useState(initial.phone);
  const [instagramUrl, setInstagramUrl] = useState(initial.instagramUrl);
  const [mapLat, setMapLat] = useState(
    initial.mapLat == null ? '' : String(initial.mapLat)
  );
  const [mapLng, setMapLng] = useState(
    initial.mapLng == null ? '' : String(initial.mapLng)
  );
  const [specialBannerEnabled, setSpecialBannerEnabled] = useState(
    initial.specialBannerEnabled
  );
  const [specialBannerText, setSpecialBannerText] = useState(
    initial.specialBannerText
  );
  const [toast, setToast] = useState<string | null>(null);

  const tableQrCards = useMemo(
    () =>
      signedTableUrls.map((t) => {
        try {
          const svg = encodeQrToSvg(t.url, 2);
          return {
            ...t,
            svg,
            dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
          };
        } catch {
          return { ...t, svg: '', dataUrl: '' };
        }
      }),
    [signedTableUrls]
  );

  const handleSave = async () => {
    const parsedLat = mapLat.trim() === '' ? null : Number(mapLat);
    const parsedLng = mapLng.trim() === '' ? null : Number(mapLng);
    const res = await updateCafeSettingsAction(cafeSlug, {
      tagline,
      address,
      phone,
      instagramUrl,
      mapLat: parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null,
      mapLng: parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null,
      specialBannerEnabled,
      specialBannerText,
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

  const handleDownloadQr = (table: number, svg: string) => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `${cafeSlug}-table-${table}-qr.svg`;
    a.click();
    URL.revokeObjectURL(href);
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

      <Card className="space-y-4 bg-[#211a16] border-[#43362e] print:hidden">
        <h2 className="text-lg font-bold">
          {labels['Storefront & Branding'] ?? 'Storefront & Branding'}
        </h2>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">
            {labels['Show banner on storefront'] ?? 'Show banner on storefront'}
          </span>
          <Switch
            checked={specialBannerEnabled}
            label={labels['Special banner'] ?? 'Special banner'}
            onChange={setSpecialBannerEnabled}
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-semibold md:col-span-2">
            {labels['Banner message'] ?? 'Banner message'}
            <input
              type="text"
              maxLength={140}
              value={specialBannerText}
              onChange={(e) => setSpecialBannerText(e.target.value)}
              placeholder="Monsoon Chai Combo ₹49"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold">
            {labels.Tagline ?? 'Tagline'}
            <input
              type="text"
              maxLength={120}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold">
            {labels.Phone ?? 'Phone'}
            <input
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            {labels.Address ?? 'Address'}
            <input
              type="text"
              maxLength={240}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            {labels['Instagram URL'] ?? 'Instagram URL'}
            <input
              type="url"
              maxLength={200}
              placeholder="https://instagram.com/yourcafe"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold">
            {labels['Map latitude'] ?? 'Map latitude'}
            <input
              type="number"
              step="any"
              placeholder="18.6771"
              value={mapLat}
              onChange={(e) => setMapLat(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
          <label className="text-sm font-semibold">
            {labels['Map longitude'] ?? 'Map longitude'}
            <input
              type="number"
              step="any"
              placeholder="73.8984"
              value={mapLng}
              onChange={(e) => setMapLng(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base"
            />
          </label>
        </div>
        <Button variant="accent" onClick={handleSave}>
          {labels.Save}
        </Button>
      </Card>

      <MfaSettingsCard
        cafeSlug={cafeSlug}
        labels={labels}
        onToast={(msg) => setToast(msg)}
      />

      <Card className="space-y-4 bg-[#211a16] border-[#43362e] print:border-0 print:bg-white print:text-black">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <h2 className="text-lg font-bold">
            {labels['Printable Table QR Cards'] ?? 'Printable Table QR Cards'}
          </h2>
          <Button variant="ghost" onClick={() => window.print()}>
            {labels['Print A4'] ?? 'Print A4'}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
          {tableQrCards.map((t) => (
            <div
              key={t.table}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[#43362e] bg-[#14100e] p-4 text-center print:break-inside-avoid print:border-neutral-400 print:bg-white print:text-black"
            >
              <div className="text-base font-bold">
                {labels['Table {n}'].replace('{n}', String(t.table))}
              </div>
              {t.dataUrl ? (
                <div className="rounded-xl bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={t.dataUrl}
                    alt={`QR code for table ${t.table}`}
                    width={144}
                    height={144}
                    className="h-36 w-36"
                  />
                </div>
              ) : null}
              <p className="text-[11px] text-[#cdbcae] print:text-neutral-700">
                {labels['Scan to order at this table'] ?? 'Scan to order at this table'}
              </p>
              <button
                type="button"
                onClick={() => handleDownloadQr(t.table, t.svg)}
                className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#211a16] px-3 text-xs font-bold text-[#fff7ee] hover:bg-[#33281f] print:hidden"
              >
                {labels['Download QR'] ?? 'Download QR'}
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
