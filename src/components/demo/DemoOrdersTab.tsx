'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  getDemoModeLabel,
  getDemoOrderStatusLabel,
  getDemoPayLabel,
  localizeDemoText,
} from '@/lib/demo-i18n';
import type { DemoOrder, DemoOrderStatus } from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';

interface DemoOrdersTabProps {
  orders: DemoOrder[];
  lang: Lang;
  codeInputs: Record<string, string>;
  onCodeInputChange: (orderId: string, val: string) => void;
  onMoveOrder: (
    order: DemoOrder,
    nextStatus: DemoOrderStatus,
    reason?: string
  ) => void;
  onMarkPaid: (orderId: string) => void;
  onInvalidCancelReason: () => void;
}

export function DemoOrdersTab({
  orders,
  lang,
  codeInputs,
  onCodeInputChange,
  onMoveOrder,
  onMarkPaid,
  onInvalidCancelReason,
}: DemoOrdersTabProps) {
  const [orderView, setOrderView] = useState<'live' | 'history'>('live');
  const [modeFilter, setModeFilter] = useState<
    'all' | 'dine_in' | 'pickup' | 'delivery'
  >('all');
  const [tableFilter, setTableFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'table'>('newest');
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');

  const liveOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'new' || o.status === 'cooking' || o.status === 'ready'
      ),
    [orders]
  );

  const historyOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'done' || o.status === 'cancelled')
        .slice(0, 30),
    [orders]
  );

  const tableOptions = useMemo(() => {
    const base = orderView === 'live' ? liveOrders : historyOrders;
    const set = new Set<string>();
    for (const o of base) {
      if (o.mode === 'dine_in' && o.tableNo) set.add(o.tableNo);
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [orderView, liveOrders, historyOrders]);

  const displayedOrders = useMemo(() => {
    const base = orderView === 'live' ? liveOrders : historyOrders;
    const filtered = base.filter((o) => {
      if (modeFilter !== 'all' && o.mode !== modeFilter) return false;
      if (tableFilter !== 'all' && o.tableNo !== tableFilter) return false;
      return true;
    });
    const copy = [...filtered];
    if (sortBy === 'oldest') {
      copy.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    } else if (sortBy === 'table') {
      copy.sort((a, b) => {
        const ta = a.tableNo ? Number(a.tableNo) || 999 : 9999;
        const tb = b.tableNo ? Number(b.tableNo) || 999 : 9999;
        if (ta !== tb) return ta - tb;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
    } else {
      copy.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return copy;
  }, [orderView, liveOrders, historyOrders, modeFilter, tableFilter, sortBy]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setOrderView('live');
              setTableFilter('all');
            }}
            className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
              orderView === 'live'
                ? 'bg-[var(--acc)] text-[var(--onmain)]'
                : 'border border-[var(--line)] bg-[var(--card)]'
            }`}
          >
            {t(lang, 'Live orders')} ({liveOrders.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderView('history');
              setTableFilter('all');
            }}
            className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
              orderView === 'history'
                ? 'bg-[var(--acc)] text-[var(--onmain)]'
                : 'border border-[var(--line)] bg-[var(--card)]'
            }`}
          >
            {t(lang, 'History')} ({historyOrders.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t(lang, 'All modes')}
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value as typeof modeFilter);
              if (e.target.value !== 'dine_in' && e.target.value !== 'all') {
                setTableFilter('all');
              }
            }}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-sm text-[var(--ink)]"
          >
            <option value="all">{t(lang, 'All modes')}</option>
            <option value="dine_in">{t(lang, 'Dine in')}</option>
            <option value="pickup">{t(lang, 'Pickup')}</option>
            <option value="delivery">{t(lang, 'Delivery')}</option>
          </select>

          {tableOptions.length > 0 && (
            <select
              aria-label={t(lang, 'Filter by table')}
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="all">{t(lang, 'All tables')}</option>
              {tableOptions.map((tb) => (
                <option key={tb} value={tb}>
                  {t(lang, 'Table {n}', { n: tb })}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label={t(lang, 'Sort')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-sm text-[var(--ink)]"
          >
            <option value="newest">{t(lang, 'Newest first')}</option>
            <option value="oldest">{t(lang, 'Oldest first')}</option>
            <option value="table">{t(lang, 'By table')}</option>
          </select>
        </div>
      </div>

      {displayedOrders.length === 0 ? (
        <Card className="border-[var(--line)] bg-[var(--card)] py-8 text-center text-sm text-[var(--mut)]">
          {t(lang, 'No orders here.')}
        </Card>
      ) : (
        <div className="space-y-3">
          {displayedOrders.map((o) => (
            <Card key={o.id} className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">#{o.token}</span>
                    {o.mode === 'dine_in' && o.tableNo && (
                      <span className="rounded-lg bg-[var(--main)] px-2 py-0.5 text-xs font-bold text-[var(--onmain)]">
                        {t(lang, 'Table {n}', { n: o.tableNo })}
                      </span>
                    )}
                    <span className="text-sm text-[var(--mut)]">
                      {getDemoModeLabel(lang, o.mode)}
                    </span>
                    <span className="rounded-lg bg-[var(--soft2)] px-2 py-0.5 text-xs font-bold text-[var(--main)]">
                      {getDemoOrderStatusLabel(lang, o.status)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--mut)]">
                    {o.guestName} · {formatPaise(o.totalPaise, lang)} ·{' '}
                    {getDemoPayLabel(lang, o.payMethod)}{' '}
                    {o.paidAt ? `(${t(lang, 'paid')})` : ''}
                  </p>
                  <p className="text-xs text-[var(--ink)]/90">
                    {o.items
                      .map(
                        (li) =>
                          `${li.qty} × ${localizeDemoText(li.itemName, lang)} (${localizeDemoText(li.variantName, lang)}${
                            li.addons.length > 0
                              ? `, +${li.addons
                                  .map((a) => localizeDemoText(a, lang))
                                  .join(', ')}`
                              : ''
                          })`
                      )
                      .join(' · ')}
                  </p>
                  {o.note && (
                    <p className="text-xs text-[var(--acc)]">
                      {t(lang, 'Note for the kitchen')}:{' '}
                      {localizeDemoText(o.note, lang)}
                    </p>
                  )}
                  {o.status === 'cancelled' && o.cancelReason && (
                    <p className="text-xs text-[var(--red)]">
                      {t(lang, 'Reason')}:{' '}
                      {localizeDemoText(o.cancelReason, lang)}
                    </p>
                  )}
                  {o.status === 'ready' && o.mode !== 'dine_in' && (
                    <p className="text-xs text-[var(--acc)]">
                      {t(lang, 'Order code')}: <strong>{o.code}</strong>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!o.paidAt && o.status !== 'cancelled' && (
                    <Button variant="primary" onClick={() => onMarkPaid(o.id)}>
                      {t(lang, 'Mark paid')}
                    </Button>
                  )}
                  {o.status === 'new' && (
                    <Button
                      variant="accent"
                      onClick={() => onMoveOrder(o, 'cooking')}
                    >
                      {t(lang, 'Start cooking')}
                    </Button>
                  )}
                  {o.status === 'cooking' && (
                    <Button
                      variant="accent"
                      onClick={() => onMoveOrder(o, 'ready')}
                    >
                      {t(lang, 'Mark ready')}
                    </Button>
                  )}
                  {o.status === 'ready' && o.mode !== 'dine_in' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={codeInputs[o.id] ?? ''}
                        onChange={(e) => onCodeInputChange(o.id, e.target.value)}
                        placeholder={t(lang, '4-digit code')}
                        aria-label={t(lang, '4-digit code')}
                        className="min-h-[44px] w-28 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2 text-center text-base"
                      />
                      <Button
                        variant="accent"
                        onClick={() => onMoveOrder(o, 'done')}
                      >
                        {t(lang, 'Hand over')}
                      </Button>
                    </div>
                  )}
                  {o.status === 'ready' && o.mode === 'dine_in' && (
                    <Button
                      variant="accent"
                      onClick={() => onMoveOrder(o, 'done')}
                    >
                      {t(lang, 'Hand over')}
                    </Button>
                  )}
                  {(o.status === 'new' || o.status === 'cooking') && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        setCancelOrderId(o.id);
                        setCancelReasonInput('');
                      }}
                    >
                      {t(lang, 'Reject')}
                    </Button>
                  )}
                </div>
              </div>

              {cancelOrderId === o.id && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
                  <input
                    type="text"
                    value={cancelReasonInput}
                    onChange={(e) => setCancelReasonInput(e.target.value)}
                    placeholder={t(lang, 'Cancel reason')}
                    aria-label={t(lang, 'Cancel reason')}
                    className="min-h-[44px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
                  />
                  <Button
                    variant="danger"
                    onClick={() => {
                      const reason = cancelReasonInput.trim();
                      if (!reason) {
                        onInvalidCancelReason();
                        return;
                      }
                      onMoveOrder(o, 'cancelled', reason);
                      setCancelOrderId(null);
                      setCancelReasonInput('');
                    }}
                  >
                    {t(lang, 'Confirm')}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setCancelOrderId(null)}
                  >
                    {t(lang, 'Close')}
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
