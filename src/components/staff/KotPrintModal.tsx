'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatIstTime } from '@/lib/dates';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';

export interface KotOrderData {
  token: number;
  mode: 'dine_in' | 'pickup' | 'delivery';
  tableNo?: number | string | null;
  createdAt: string;
  items: Array<{
    name: string;
    qty: number;
    options?: string;
  }>;
  note?: string | null;
  guestName?: string | null;
  guestPhone?: string | null;
  address?: string | null;
  pay: 'counter' | 'upi';
  paidAt?: string | null;
  totalPaise: number;
}

export interface KotPrintModalProps {
  open: boolean;
  onClose: () => void;
  cafeName: string;
  order: KotOrderData | null;
  lang: Lang;
  labels: Record<string, string>;
}

export function KotPrintModal({
  open,
  onClose,
  cafeName,
  order,
  lang,
  labels,
}: KotPrintModalProps) {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('80mm');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !order) return null;

  const modeLabel =
    order.mode === 'dine_in' && order.tableNo
      ? `${labels.Table ?? 'Table'} ${order.tableNo}`
      : order.mode.toUpperCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels['Kitchen Ticket'] ?? 'Kitchen Ticket'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 print:static print:bg-white print:p-0"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#43362e] bg-[#211a16] p-5 text-[#fff7ee] shadow-2xl print:max-w-none print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <h2 className="text-lg font-bold">
            {labels['Kitchen Ticket'] ?? 'Kitchen Ticket'}
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#cdbcae]">
              {labels['Paper width'] ?? 'Paper width'}
            </span>
            <button
              type="button"
              onClick={() => setPaperWidth('58mm')}
              className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold ${
                paperWidth === '58mm'
                  ? 'bg-[#ff5a1f] text-white'
                  : 'border border-[#43362e] bg-[#14100e] text-[#cdbcae]'
              }`}
            >
              58mm
            </button>
            <button
              type="button"
              onClick={() => setPaperWidth('80mm')}
              className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold ${
                paperWidth === '80mm'
                  ? 'bg-[#ff5a1f] text-white'
                  : 'border border-[#43362e] bg-[#14100e] text-[#cdbcae]'
              }`}
            >
              80mm
            </button>
          </div>
        </div>

        {/* Thermal Receipt Preview */}
        <div
          className="mx-auto rounded-lg bg-white p-4 font-mono text-xs text-black shadow-inner print:mx-0 print:rounded-none print:p-1 print:shadow-none"
          style={{ width: paperWidth === '58mm' ? '220px' : '302px', maxWidth: '100%' }}
        >
          <div className="border-b border-dashed border-black pb-2 text-center">
            <p className="text-sm font-bold uppercase">{cafeName}</p>
            <p className="font-semibold">{labels['Kitchen Ticket'] ?? 'KOT'}</p>
            <p>{formatIstTime(new Date(order.createdAt), lang)}</p>
          </div>

          <div className="border-b border-dashed border-black py-2 text-center">
            <p className="text-xl font-black">
              {labels.Token ?? 'Token'} #{order.token}
            </p>
            <p className="text-sm font-bold">{modeLabel}</p>
          </div>

          <ul className="space-y-1.5 border-b border-dashed border-black py-2">
            {order.items.map((item, idx) => (
              <li key={idx} className="leading-snug">
                <span className="font-bold">{item.qty} × </span>
                <span>{item.name}</span>
                {item.options ? (
                  <p className="pl-4 text-[11px] text-neutral-700">{item.options}</p>
                ) : null}
              </li>
            ))}
          </ul>

          {order.note ? (
            <div className="border-b border-dashed border-black py-2 font-bold">
              NOTE: {order.note}
            </div>
          ) : null}

          {order.mode !== 'dine_in' && order.guestName ? (
            <div className="border-b border-dashed border-black py-2 text-[11px]">
              <p className="font-bold">{order.guestName}</p>
              {order.guestPhone ? <p>{order.guestPhone}</p> : null}
              {order.address ? <p>{order.address}</p> : null}
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 text-sm font-bold">
            <span>{order.paidAt ? labels.Paid ?? 'PAID' : order.pay.toUpperCase()}</span>
            <span>{formatPaise(order.totalPaise, lang)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2 print:hidden">
          <Button variant="ghost" onClick={onClose}>
            {labels.Close ?? 'Close'}
          </Button>
          <Button variant="accent" onClick={() => window.print()}>
            {labels['Print ticket'] ?? 'Print ticket'}
          </Button>
        </div>
      </div>
    </div>
  );
}
