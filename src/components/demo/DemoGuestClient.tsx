'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CookingPan } from '@/components/motion/CookingPan';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import {
  createSeedDemoState,
  loadDemoState,
  placeDemoOrder,
  resetDemoState,
  saveDemoState,
  subscribeDemoState,
  type DemoOrder,
  type DemoProfileId,
  type DemoState,
} from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { StaffMenuItem } from '@/server/staff-menu';

interface CartLine {
  key: string;
  itemId: string;
  itemName: string;
  variantId: string;
  variantName: string;
  unitPaise: number;
  addonNames: string[];
  addonPaise: number;
  qty: number;
}

export function DemoGuestClient() {
  const [lang, setLang] = useState<Lang>('en');
  const [activeProfile, setActiveProfile] = useState<DemoProfileId>('admin');
  const [state, setState] = useState<DemoState>(() =>
    createSeedDemoState(new Date(), 'admin')
  );
  const [hydrated, setHydrated] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [mode, setMode] = useState<'dine_in' | 'pickup' | 'delivery'>('pickup');
  const [tableNo, setTableNo] = useState('3');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [address, setAddress] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi'>('upi');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Booking form
  const [bkName, setBkName] = useState('');
  const [bkPhone, setBkPhone] = useState('');
  const [bkParty, setBkParty] = useState('4');
  const [bkTime, setBkTime] = useState('19:30');

  useEffect(() => {
    let target: DemoProfileId = activeProfile;
    queueMicrotask(() => {
      try {
        const p = new URLSearchParams(window.location.search).get('profile');
        if (p === '0' || p === 'admin') {
          target = p;
          setActiveProfile(p);
        }
      } catch {
        // ignore
      }
      setState(loadDemoState(target));
      setHydrated(true);
    });
    return subscribeDemoState((next) => setState(next), activeProfile);
  }, [activeProfile]);

  const visibleItems = useMemo(
    () =>
      state.items.filter(
        (it) =>
          !it.deletedAt &&
          (catFilter === 'all' || it.categoryId === catFilter)
      ),
    [state.items, catFilter]
  );

  const activeOrder: DemoOrder | null = useMemo(
    () => state.orders.find((o) => o.id === activeOrderId) ?? null,
    [state.orders, activeOrderId]
  );

  const cartTotalPaise = cart.reduce(
    (s, l) => s + (l.unitPaise + l.addonPaise) * l.qty,
    0
  );

  const addToCart = (item: StaffMenuItem, variantIdx = 0) => {
    if (item.soldOut || item.variants.length === 0) return;
    const v = item.variants[variantIdx] ?? item.variants[0];
    const key = `${item.id}:${v.id}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          itemName: item.name,
          variantId: v.id,
          variantName: v.name,
          unitPaise: v.pricePaise,
          addonNames: [],
          addonPaise: 0,
          qty: 1,
        },
      ];
    });
  };

  const handlePlaceOrder = () => {
    if (!state.settings.takingOrders) {
      setToast(t(lang, 'Not taking orders right now'));
      return;
    }
    if (cart.length === 0) return;
    const digits = guestPhone.replace(/\D/g, '').slice(-10);
    if (!guestName.trim() || digits.length !== 10) {
      setToast(t(lang, 'Enter a valid 10-digit phone number.'));
      return;
    }
    if (mode === 'delivery' && !address.trim()) {
      setToast(t(lang, 'Please fill in all required details.'));
      return;
    }
    const { nextState, order } = placeDemoOrder(state, {
      mode,
      tableNo: mode === 'dine_in' ? tableNo : null,
      guestName: guestName.trim(),
      guestPhone: digits,
      address: mode === 'delivery' ? address.trim() : null,
      payMethod,
      totalPaise: cartTotalPaise,
      items: cart.map((l) => ({
        itemId: l.itemId,
        itemName: l.itemName,
        variantName: l.variantName,
        qty: l.qty,
        unitPaise: l.unitPaise + l.addonPaise,
        lineTotalPaise: (l.unitPaise + l.addonPaise) * l.qty,
        addons: l.addonNames,
      })),
    }, activeProfile);
    setState(nextState);
    setCart([]);
    setActiveOrderId(order.id);
    setToast(`${t(lang, 'Order sent')} #${order.token}`);
  };

  const handleGuestCancel = () => {
    if (!activeOrder || activeOrder.status !== 'new') return;
    const next: DemoState = {
      ...state,
      orders: state.orders.map((o) =>
        o.id === activeOrder.id
          ? {
              ...o,
              status: 'cancelled',
              cancelledAt: new Date().toISOString(),
              cancelReason: 'Guest cancelled',
              cancelledBy: 'Guest',
            }
          : o
      ),
    };
    saveDemoState(next, activeProfile);
    setState(next);
  };

  const handleBooking = () => {
    const digits = bkPhone.replace(/\D/g, '').slice(-10);
    if (!bkName.trim() || digits.length !== 10) {
      setToast(t(lang, 'Enter a valid 10-digit phone number.'));
      return;
    }
    const next: DemoState = {
      ...state,
      bookings: [
        {
          id: `demo-bk-${Date.now()}`,
          guestName: bkName.trim(),
          guestPhone: digits,
          partySize: Math.max(1, Number(bkParty) || 2),
          bookingTime: bkTime,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...state.bookings,
      ],
    };
    saveDemoState(next, activeProfile);
    setState(next);
    setBkName('');
    setBkPhone('');
    setToast(t(lang, 'Request received'));
  };

  return (
    <div className="min-h-screen bg-[#14100e] text-[#fff7ee]">
      <div className="border-b border-amber-500/40 bg-amber-950/70 px-4 py-2 text-xs text-amber-200">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            {t(lang, 'Demo mode — changes stay in this browser')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(['admin', '0'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setActiveProfile(p);
                  setState(loadDemoState(p));
                  setCart([]);
                  setActiveOrderId(null);
                }}
                className={`rounded-lg px-2 py-1 font-bold ${
                  activeProfile === p
                    ? 'bg-[#2eb872] text-[#0c1a12]'
                    : 'bg-[#211a16]'
                }`}
              >
                {p === '0' ? 'Rushikesh (0)' : 'Admin'}
              </button>
            ))}
            {(['en', 'hi', 'mr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-lg px-2 py-1 font-bold uppercase ${
                  lang === l ? 'bg-[#ffc21a] text-[#14100e]' : 'bg-[#211a16]'
                }`}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setState(resetDemoState(activeProfile));
                setCart([]);
                setActiveOrderId(null);
                setToast(t(lang, 'Reset demo data'));
              }}
              className="rounded-lg border border-amber-400/50 px-2.5 py-1 font-semibold hover:bg-amber-900/50"
            >
              {t(lang, 'Reset demo data')}
            </button>
            <Link
              href="/demo/admin"
              className="rounded-lg bg-[#e3a857] px-2.5 py-1 font-bold text-[#14100e]"
            >
              {t(lang, 'Demo Admin')}
            </Link>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-6 p-4 pb-20">
        <header className="space-y-1">
          <h1 className="text-3xl font-bold">{state.settings.name}</h1>
          <p className="text-sm text-[#cdbcae]">
            {state.settings.takingOrders
              ? t(lang, 'Open now')
              : t(lang, 'Not taking orders right now')}
          </p>
        </header>

        {activeOrder && (
          <Card className="space-y-3 border-[#e3a857]/50 bg-[#211a16]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[#cdbcae]">#{activeOrder.token}</p>
                <h2 className="text-xl font-bold">{activeOrder.status}</h2>
              </div>
              <span className="rounded-xl bg-[#33281f] px-3 py-1.5 text-sm font-bold text-[#ffc21a]">
                {t(lang, 'Code')}: {activeOrder.code}
              </span>
            </div>
            <CookingPan
              status={
                activeOrder.status === 'new' || activeOrder.status === 'accepted'
                  ? 'new'
                  : activeOrder.status === 'cooking'
                    ? 'cooking'
                    : activeOrder.status === 'ready'
                      ? 'ready'
                      : activeOrder.status === 'cancelled'
                        ? 'cancelled'
                        : 'done'
              }
            />
            {activeOrder.status === 'new' && (
              <Button variant="danger" onClick={handleGuestCancel}>
                {t(lang, 'Cancel')}
              </Button>
            )}
          </Card>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
              catFilter === 'all'
                ? 'bg-[#ffc21a] text-[#14100e]'
                : 'border border-[#43362e] bg-[#211a16]'
            }`}
          >
            {t(lang, 'All')}
          </button>
          {state.categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
                catFilter === c.id
                  ? 'bg-[#ffc21a] text-[#14100e]'
                  : 'border border-[#43362e] bg-[#211a16]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {visibleItems.map((item) => {
            const firstVariant = item.variants[0];
            return (
              <Card
                key={item.id}
                className="flex gap-3 border-[#43362e] bg-[#211a16]"
              >
                {item.photo && (
                  <img
                    src={item.photo}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold">{item.name}</h3>
                    {firstVariant && (
                      <span className="text-sm font-bold text-[#ffc21a]">
                        {formatPaise(firstVariant.pricePaise, lang)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#cdbcae]">{item.description}</p>
                  <div className="flex flex-wrap gap-1 text-[11px] text-[#cdbcae]">
                    {item.isVeg === true && <span>{t(lang, 'Veg')}</span>}
                    {item.hasJain === true && <span>· {t(lang, 'Jain')}</span>}
                    {item.hasEgg === true && <span>· {t(lang, 'Egg')}</span>}
                    {item.hasNuts === true && <span>· {t(lang, 'Nuts')}</span>}
                    {item.hasMilk === true && <span>· {t(lang, 'Milk')}</span>}
                  </div>
                  <div className="pt-1">
                    <Button
                      variant="accent"
                      disabled={item.soldOut || !hydrated}
                      onClick={() => addToCart(item)}
                    >
                      {item.soldOut ? t(lang, 'Sold out') : t(lang, 'Add')}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {cart.length > 0 && (
          <Card className="space-y-3 border-[#e3a857] bg-[#211a16]">
            <h2 className="text-lg font-bold">
              {t(lang, 'Cart')} ({formatPaise(cartTotalPaise, lang)})
            </h2>
            <div className="space-y-1 text-sm">
              {cart.map((l) => (
                <div key={l.key} className="flex justify-between">
                  <span>
                    {l.qty} × {l.itemName} ({l.variantName})
                  </span>
                  <span>
                    {formatPaise((l.unitPaise + l.addonPaise) * l.qty, lang)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(['dine_in', 'pickup', 'delivery'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`min-h-[44px] rounded-xl px-3 text-sm font-semibold ${
                    mode === m
                      ? 'bg-[#ffc21a] text-[#14100e]'
                      : 'border border-[#43362e] bg-[#14100e]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder={t(lang, 'Name')}
                className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
              />
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder={t(lang, 'Phone')}
                className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
              />
              {mode === 'dine_in' && (
                <input
                  type="text"
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                  placeholder="Table"
                  className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                />
              )}
              {mode === 'delivery' && (
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t(lang, 'Address')}
                  className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(['upi', 'cash'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPayMethod(p)}
                  className={`min-h-[44px] rounded-xl px-3 text-sm font-semibold uppercase ${
                    payMethod === p
                      ? 'bg-[#2eb872] text-[#0c1a12]'
                      : 'border border-[#43362e] bg-[#14100e]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <Button variant="accent" onClick={handlePlaceOrder}>
              {t(lang, 'Place order')}
            </Button>
          </Card>
        )}

        <Card className="space-y-3 border-[#43362e] bg-[#211a16]">
          <h2 className="text-lg font-bold">{t(lang, 'Book a table')}</h2>
          <div className="grid gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={bkName}
              onChange={(e) => setBkName(e.target.value)}
              placeholder={t(lang, 'Name')}
              className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
            <input
              type="tel"
              value={bkPhone}
              onChange={(e) => setBkPhone(e.target.value)}
              placeholder={t(lang, 'Phone')}
              className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={bkParty}
              onChange={(e) => setBkParty(e.target.value)}
              placeholder={t(lang, 'Party size')}
              className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
            <input
              type="text"
              value={bkTime}
              onChange={(e) => setBkTime(e.target.value)}
              placeholder="19:30"
              className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
          </div>
          <Button variant="primary" onClick={handleBooking}>
            {t(lang, 'Book a table')}
          </Button>
        </Card>
      </main>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
