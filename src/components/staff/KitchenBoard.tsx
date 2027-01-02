'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  handOverOrderAction,
  markPaidAction,
  moveOrderAction,
} from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import { KotPrintModal, type KotOrderData } from '@/components/staff/KotPrintModal';
import { formatIstTime } from '@/lib/dates';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { StaffRole } from '@/server/auth';
import type { BoardOrder } from '@/server/staff-ops';

export interface KitchenBoardProps {
  cafeSlug: string;
  role: StaffRole;
  lang: Lang;
  initialOrders: BoardOrder[];
  labels: Record<string, string>;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context errors
  }
}

export function KitchenBoard({
  cafeSlug,
  role,
  lang,
  initialOrders,
  labels,
}: KitchenBoardProps) {
  const [orders, setOrders] = useState<BoardOrder[]>(initialOrders);
  const [soundOn, setSoundOn] = useState(false);
  const [offlineTime, setOfflineTime] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [handoverId, setHandoverId] = useState<string | null>(null);
  const [handoverCode, setHandoverCode] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [kotOrder, setKotOrder] = useState<KotOrderData | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const etagRef = useRef<string | null>(null);
  const knownIdsRef = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));
  const lastSuccessRef = useRef<Date>(new Date());

  const poll = useCallback(async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const res = await fetch(`/api/v1/staff/${cafeSlug}/board`, {
        headers: etagRef.current ? { 'If-None-Match': etagRef.current } : {},
        cache: 'no-store',
      });
      if (res.status === 304) {
        lastSuccessRef.current = new Date();
        setOfflineTime(null);
        return;
      }
      if (!res.ok) throw new Error('poll error');
      const etag = res.headers.get('etag');
      if (etag) etagRef.current = etag;
      const body = (await res.json()) as { orders: BoardOrder[] };

      const hasNew = body.orders.some(
        (o) => o.status === 'new' && !knownIdsRef.current.has(o.id)
      );
      knownIdsRef.current = new Set(body.orders.map((o) => o.id));
      if (hasNew && soundOn) playChime();

      setOrders(body.orders);
      lastSuccessRef.current = new Date();
      setOfflineTime(null);
    } catch {
      setOfflineTime(formatIstTime(lastSuccessRef.current, lang));
    }
  }, [cafeSlug, lang, soundOn]);

  useEffect(() => {
    const pollTimer = setInterval(() => void poll(), 5000);
    const clockTimer = setInterval(() => setNowMs(Date.now()), 30000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(pollTimer);
      clearInterval(clockTimer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [poll]);

  const handleMove = async (
    orderId: string,
    from: BoardOrder['status'],
    to: 'cooking' | 'ready' | 'done' | 'cancelled',
    cancelReason = ''
  ) => {
    const res = await moveOrderAction(cafeSlug, {
      orderId,
      from,
      to,
      reason: cancelReason,
    });
    if (!res.ok) {
      setToast(
        res.code === 'ALREADY_MOVED'
          ? labels['Already moved']
          : labels['Try again']
      );
      await poll();
      return;
    }
    setRejectingId(null);
    setReason('');
    await poll();
  };

  const handleHandoverSubmit = async (orderId: string) => {
    const res = await handOverOrderAction(cafeSlug, {
      orderId,
      code: handoverCode,
      overrideReason,
    });
    if (!res.ok) {
      setToast(
        res.code === 'BAD_CODE'
          ? labels['Wrong code']
          : res.code === 'RATE_LIMITED'
            ? labels['Too many attempts. Try again later.']
            : res.code === 'ALREADY_MOVED'
              ? labels['Already moved']
              : labels['Try again']
      );
      return;
    }
    setHandoverId(null);
    setHandoverCode('');
    setOverrideReason('');
    await poll();
  };

  const handleMarkPaid = async (orderId: string) => {
    const res = await markPaidAction(cafeSlug, orderId);
    if (!res.ok) {
      setToast(labels['Try again']);
      return;
    }
    setToast(labels.Paid);
    await poll();
  };

  const canMarkPaid = role === 'manager' || role === 'owner';
  const columns: Array<{ status: BoardOrder['status']; title: string }> = [
    { status: 'new', title: labels.New },
    { status: 'cooking', title: labels.Cooking },
    { status: 'ready', title: labels.Ready },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{labels['Live orders']}</h1>
        <Button
          variant={soundOn ? 'primary' : 'ghost'}
          onClick={() => {
            setSoundOn(true);
            playChime();
          }}
        >
          {soundOn ? labels['Sound on'] : labels['Turn on sound']}
        </Button>
      </div>

      {offlineTime ? (
        <p role="status" className="rounded-xl bg-[#4b2015] px-3 py-2 text-sm text-[#ff9a7c]">
          {(labels['Offline, last updated {t}'] ?? 'Offline, last updated {t}').replace(
            '{t}',
            offlineTime
          )}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#211a16] px-3 py-2 border border-[#43362e]">
                <h2 className="text-lg font-bold">{col.title}</h2>
                <span className="rounded-full bg-[#33281f] px-2.5 py-0.5 text-sm font-bold">
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <Card className="bg-[#211a16] border-[#43362e] text-sm text-[#cdbcae]">
                  {labels['No orders here.']}
                </Card>
              ) : (
                list.map((o) => {
                  const waitMin = Math.max(
                    0,
                    Math.floor((nowMs - new Date(o.createdAt).getTime()) / 60000)
                  );
                  const overdue = waitMin >= 15;
                  return (
                    <Card
                      key={o.id}
                      className={`space-y-3 bg-[#211a16] ${
                        overdue ? 'border-[#ff5a1f]' : 'border-[#43362e]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-lg">
                          {labels.Token} {o.token}
                          {o.mode === 'dine_in' && o.tableNo
                            ? ` · ${labels.Table} ${o.tableNo}`
                            : ` · ${o.mode}`}
                        </strong>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                            overdue
                              ? 'bg-[#4b2015] text-[#ff9a7c]'
                              : 'bg-[#33281f] text-[#cdbcae]'
                          }`}
                        >
                          {(labels['{n} min'] ?? '{n} min').replace('{n}', String(waitMin))}
                        </span>
                      </div>

                      <ul className="space-y-1 text-sm">
                        {o.items.map((it, idx) => (
                          <li key={idx}>
                            {it.qty} × {it.name}
                            {it.options ? ` (${it.options})` : ''}
                          </li>
                        ))}
                      </ul>

                      {o.mode !== 'dine_in' && o.guestName ? (
                        <div className="rounded-lg bg-[#33281f] px-2.5 py-1.5 text-xs text-[#fff7ee]">
                          <p className="font-semibold">{o.guestName}</p>
                          {o.mode === 'delivery' ? (
                            <>
                              {o.guestPhone ? <p>{o.guestPhone}</p> : null}
                              {o.address ? <p>{o.address}</p> : null}
                            </>
                          ) : null}
                        </div>
                      ) : null}

                      {o.note ? (
                        <p className="rounded-lg bg-[#33281f] px-2.5 py-1.5 text-xs text-[#ffc21a]">
                          {o.note}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#43362e] pt-2 text-sm">
                        <span>
                          {formatPaise(o.totalPaise, lang)} ·{' '}
                          {o.paidAt ? labels.Paid : o.pay.toUpperCase()}
                        </span>
                        {canMarkPaid && !o.paidAt ? (
                          <div className="flex flex-col items-end gap-1">
                            {o.pay === 'upi' ? (
                              <span className="text-[11px] text-[#cdbcae]">
                                {labels['Check your UPI app before marking paid.']}
                              </span>
                            ) : null}
                            <Button variant="ghost" onClick={() => handleMarkPaid(o.id)}>
                              {labels['Mark paid']}
                            </Button>
                          </div>
                        ) : null}
                      </div>

                      {handoverId === o.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={handoverCode}
                            onChange={(e) => setHandoverCode(e.target.value)}
                            placeholder={labels['4-digit code']}
                            aria-label={labels['4-digit code']}
                            className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                          />
                          {canMarkPaid ? (
                            <input
                              type="text"
                              value={overrideReason}
                              onChange={(e) => setOverrideReason(e.target.value)}
                              placeholder={labels['Override reason']}
                              aria-label={labels['Override reason']}
                              className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                            />
                          ) : null}
                          <div className="flex gap-2">
                            <Button
                              variant="primary"
                              onClick={() => void handleHandoverSubmit(o.id)}
                            >
                              {labels['Hand over']}
                            </Button>
                            <Button variant="ghost" onClick={() => setHandoverId(null)}>
                              {labels.Close}
                            </Button>
                          </div>
                        </div>
                      ) : rejectingId === o.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder={labels.Reason}
                            aria-label={labels.Reason}
                            className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                          />
                          <div className="flex gap-2">
                            <Button
                              variant="danger"
                              disabled={reason.trim().length < 3}
                              onClick={() => handleMove(o.id, o.status, 'cancelled', reason)}
                            >
                              {labels.Reject}
                            </Button>
                            <Button variant="ghost" onClick={() => setRejectingId(null)}>
                              {labels.Close}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {o.status === 'new' ? (
                            <Button
                              variant="accent"
                              onClick={() => handleMove(o.id, 'new', 'cooking')}
                            >
                              {labels['Start cooking']}
                            </Button>
                          ) : null}
                          {o.status === 'cooking' ? (
                            <Button
                              variant="accent"
                              onClick={() => handleMove(o.id, 'cooking', 'ready')}
                            >
                              {labels['Mark ready']}
                            </Button>
                          ) : null}
                          {o.status === 'ready' ? (
                            <Button
                              variant="primary"
                              onClick={() => {
                                if (o.mode === 'dine_in') {
                                  void handleMove(o.id, 'ready', 'done');
                                } else {
                                  setHandoverId(o.id);
                                  setHandoverCode('');
                                  setOverrideReason('');
                                }
                              }}
                            >
                              {labels['Hand over']}
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            onClick={() =>
                              setKotOrder({
                                token: o.token,
                                mode: o.mode,
                                tableNo: o.tableNo,
                                createdAt: o.createdAt,
                                items: o.items,
                                note: o.note,
                                guestName: o.guestName,
                                guestPhone: o.guestPhone,
                                address: o.address,
                                pay: o.pay,
                                paidAt: o.paidAt,
                                totalPaise: o.totalPaise,
                              })
                            }
                          >
                            {labels['Print KOT'] ?? 'Print KOT'}
                          </Button>
                          <Button variant="danger" onClick={() => setRejectingId(o.id)}>
                            {labels.Reject}
                          </Button>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </section>
          );
        })}
      </div>

      <KotPrintModal
        open={kotOrder !== null}
        onClose={() => setKotOrder(null)}
        cafeName={cafeSlug.toUpperCase()}
        order={kotOrder}
        lang={lang}
        labels={labels}
      />

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
