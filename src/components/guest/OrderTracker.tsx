'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cancelGuestOrderAction } from '@/app/[cafe]/actions';
import { CookingPan } from '@/components/motion/CookingPan';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatIstTime } from '@/lib/dates';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import { playOrderReadyAlert } from '@/lib/ready-alert';
import type { GuestOrderView } from '@/server/orders';

export interface OrderTrackerProps {
  initialOrder: GuestOrderView;
  lang: Lang;
  labels: Record<string, string>;
}

const STEPS: Array<{ status: GuestOrderView['status']; labelKey: string }> = [
  { status: 'new', labelKey: 'Received' },
  { status: 'cooking', labelKey: 'Cooking' },
  { status: 'ready', labelKey: 'Ready' },
  { status: 'done', labelKey: 'Done' },
];

const HEADLINE_BY_STATUS: Record<GuestOrderView['status'], string> = {
  new: 'We got your order',
  cooking: 'It is on the fire',
  ready: 'Come and get it',
  done: 'Enjoy your food',
  cancelled: 'This order was cancelled',
};

export function OrderTracker({ initialOrder, lang, labels }: OrderTrackerProps) {
  const router = useRouter();
  const [order, setOrder] = useState<GuestOrderView>(initialOrder);
  const [offlineTime, setOfflineTime] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [readyAlertOn, setReadyAlertOn] = useState(false);
  const prevStatusRef = useRef<GuestOrderView['status']>(initialOrder.status);
  const etagRef = useRef<string | null>(null);
  const lastSuccessRef = useRef<Date>(new Date());

  useEffect(() => {
    if (
      readyAlertOn &&
      prevStatusRef.current !== 'ready' &&
      order.status === 'ready'
    ) {
      playOrderReadyAlert();
    }
    prevStatusRef.current = order.status;
  }, [order.status, readyAlertOn]);

  useEffect(() => {
    if (order.status === 'done' || order.status === 'cancelled') return;

    let timer: ReturnType<typeof setInterval> | null = null;

    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/v1/order/${order.trackKey}`, {
          headers: etagRef.current ? { 'If-None-Match': etagRef.current } : {},
          cache: 'no-store',
        });
        if (res.status === 304) {
          lastSuccessRef.current = new Date();
          setOfflineTime(null);
          return;
        }
        if (!res.ok) {
          throw new Error('poll failed');
        }
        const nextEtag = res.headers.get('etag');
        if (nextEtag) etagRef.current = nextEtag;
        const data = (await res.json()) as GuestOrderView;
        setOrder(data);
        lastSuccessRef.current = new Date();
        setOfflineTime(null);
      } catch {
        setOfflineTime(formatIstTime(lastSuccessRef.current, lang));
      }
    };

    timer = setInterval(poll, 8000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void poll();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [order.trackKey, order.status, lang]);

  const activeIdx = STEPS.findIndex((s) => s.status === order.status);

  const handleCancel = async () => {
    setCancelling(true);
    const res = await cancelGuestOrderAction(order.trackKey);
    if (res.ok) {
      setOrder((prev) => ({
        ...prev,
        status: 'cancelled',
        cancelReason: 'Cancelled by guest',
      }));
    }
    setCancelling(false);
  };

  const handleOrderAgain = () => {
    router.push(`/${order.cafeSlug}#menu-preview`);
  };

  const trackUrl =
    typeof window !== 'undefined' ? window.location.href : '';
  const whatsappText = encodeURIComponent(
    `${order.cafeName} — ${labels.Token ?? 'Token'} #${order.token}\n${labels.Total ?? 'Total'}: ${formatPaise(order.totalPaise, lang)}${trackUrl ? `\n${trackUrl}` : ''}`
  );

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6">
      {offlineTime ? (
        <p
          role="status"
          className="rounded-xl border border-[#43362e] bg-[#33281f] px-3 py-2 text-sm text-[#ffc21a]"
        >
          {(labels['Offline, last updated {t}'] ?? 'Offline, last updated {t}').replace(
            '{t}',
            offlineTime
          )}
        </p>
      ) : null}

      <Card className="space-y-4">
        <div className="flex items-center gap-4">
          <CookingPan status={order.status} />
          <div>
            <h1 className="text-2xl font-bold">
              {labels[HEADLINE_BY_STATUS[order.status]]}
            </h1>
            <p className="text-sm text-[var(--mut)]">
              {labels.Token} {order.token} · {order.cafeName}
              {order.mode === 'dine_in' && order.tableNo
                ? ` · ${labels.Table} ${order.tableNo}`
                : ''}
            </p>
          </div>
        </div>

        {order.status !== 'cancelled' ? (
          <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
            {STEPS.map((step, idx) => {
              const reached = idx <= activeIdx;
              return (
                <div
                  key={step.status}
                  className={`border-t-8 pt-2 ${
                    reached
                      ? 'border-[var(--acc)] font-semibold text-[var(--ink)]'
                      : 'border-[var(--line)] text-[var(--mut)]'
                  }`}
                >
                  {labels[step.labelKey]}
                </div>
              );
            })}
          </div>
        ) : order.cancelReason ? (
          <p className="text-sm text-[var(--mut)]">{order.cancelReason}</p>
        ) : null}

        {order.status !== 'cancelled' && order.status !== 'done' ? (
          <div className="rounded-xl bg-[var(--soft2)] px-4 py-3">
            <span className="text-sm text-[var(--mut)]">
              {labels['Show this code at the counter']}{' '}
            </span>
            <strong className="ml-2 text-2xl tracking-[3px] tabular-nums">
              {order.code}
            </strong>
          </div>
        ) : null}

        {order.pay === 'upi' && !order.paidAt && order.status !== 'cancelled' ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--soft2)] p-3 text-sm">
            <p className="font-semibold">
              {labels.UPI}: {formatPaise(order.totalPaise, lang)}
            </p>
            {order.upiId ? <p className="text-xs text-[var(--mut)]">{order.upiId}</p> : null}
            <p className="mt-1 text-xs text-[var(--mut)]">
              {labels['Show this to staff after paying']}
            </p>
          </div>
        ) : null}

        <ul className="space-y-1.5 border-t border-[var(--line)] pt-3 text-sm">
          {order.items.map((item, idx) => (
            <li key={`${item.itemId}-${idx}`} className="flex justify-between gap-2">
              <span>
                {item.qty} × {item.name}
                {item.options ? ` (${item.options})` : ''}
              </span>
              <span className="font-semibold">
                {formatPaise(item.unitPricePaise * item.qty, lang)}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
          <strong className="text-lg">
            {labels.Total}: {formatPaise(order.totalPaise, lang)}
          </strong>
          <div className="flex flex-wrap gap-2">
            {order.status !== 'done' && order.status !== 'cancelled' ? (
              <Button
                variant={readyAlertOn ? 'primary' : 'ghost'}
                onClick={() => {
                  const next = !readyAlertOn;
                  setReadyAlertOn(next);
                  if (next) playOrderReadyAlert();
                }}
              >
                {readyAlertOn
                  ? labels['Ready alert on'] ?? 'Ready alert on'
                  : labels['Turn on ready alert'] ?? 'Turn on ready alert'}
              </Button>
            ) : null}
            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
            >
              <span>{labels['Send on WhatsApp'] ?? 'Send on WhatsApp'}</span>
              <span aria-hidden="true">↗</span>
            </a>
            {order.status === 'new' ? (
              <Button
                variant="danger"
                onClick={handleCancel}
                disabled={cancelling}
              >
                {labels['Cancel order']}
              </Button>
            ) : null}
            <Button variant="primary" onClick={handleOrderAgain}>
              {labels['Order again']}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
