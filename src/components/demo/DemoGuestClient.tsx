'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CookingPan } from '@/components/motion/CookingPan';
import {
  FloatingScrollFoods,
  FloatingToppings,
} from '@/components/motion/FloatingToppings';
import { useScrollProgress } from '@/components/motion/useScrollProgress';
import { useScrollReveal } from '@/components/motion/useScrollReveal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import { computeDemoOverviewAnalytics } from '@/lib/demo-analytics';
import {
  getDemoBookingStatusLabel,
  getDemoModeLabel,
  getDemoOrderStatusLabel,
  localizeDemoText,
} from '@/lib/demo-i18n';
import {
  cancelDemoOrderAsGuest,
  createSeedDemoState,
  loadDemoState,
  placeDemoOrder,
  resetDemoState,
  saveDemoState,
  subscribeDemoState,
  type DemoOrder,
  type DemoOrderStatus,
  type DemoState,
} from '@/lib/demo-store';
import {
  DEMO_THEME_VARS,
  loadDemoTheme,
  saveDemoTheme,
  subscribeDemoTheme,
  type DemoThemeMode,
} from '@/lib/demo-theme';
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

type FeatureFilter = 'all' | 'popular' | 'best' | 'special' | 'under100';

const DEMO_TABLES = ['1', '2', '3', '4', '5', '6', '7', '8'];

function getOrderStatusSubtitle(lang: Lang, status: DemoOrderStatus): string {
  switch (status) {
    case 'new':
      return t(lang, 'We got your order');
    case 'cooking':
      return t(lang, 'It is on the fire');
    case 'ready':
      return t(lang, 'Come and get it');
    case 'done':
      return t(lang, 'Enjoy your food');
    case 'cancelled':
      return t(lang, 'This order was cancelled');
  }
}

export function DemoGuestClient() {
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<DemoThemeMode>('dark');
  const [state, setState] = useState<DemoState>(() => createSeedDemoState());
  const [hydrated, setHydrated] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [featureFilter, setFeatureFilter] = useState<FeatureFilter>('all');
  const [catFilter, setCatFilter] = useState<string>('all');

  const [customizingItem, setCustomizingItem] = useState<StaffMenuItem | null>(
    null
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [mode, setMode] = useState<'dine_in' | 'pickup' | 'delivery'>('pickup');
  const [tableNo, setTableNo] = useState('2');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [address, setAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi'>('upi');
  const [formErr, setFormErr] = useState<string | null>(null);

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Booking form
  const [bkName, setBkName] = useState('');
  const [bkPhone, setBkPhone] = useState('');
  const [bkParty, setBkParty] = useState('4');
  const [bkTime, setBkTime] = useState('19:30');
  const [bkErr, setBkErr] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      setState(loadDemoState());
      setTheme(loadDemoTheme());
      try {
        const sp = new URLSearchParams(window.location.search);
        const paramCafe = sp.get('cafe');
        if (paramCafe === 'mauli') {
          setTheme('light');
          saveDemoTheme('light');
        } else if (paramCafe === 'bombay') {
          setTheme('dark');
          saveDemoTheme('dark');
        }
        const paramTable = sp.get('table');
        if (paramTable && paramTable.trim()) {
          setTableNo(paramTable.trim());
          setMode('dine_in');
        }
        if (sp.get('view') === 'popular') {
          setFeatureFilter('popular');
        }
      } catch {
        // ignore URL query errors
      }
      setHydrated(true);
    });
    const unsubState = subscribeDemoState((next) => setState(next));
    const unsubTheme = subscribeDemoTheme((nextTheme) => setTheme(nextTheme));
    return () => {
      unsubState();
      unsubTheme();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCustomizingItem(null);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = (next: DemoThemeMode) => {
    setTheme(next);
    saveDemoTheme(next);
  };

  const effectiveMode =
    mode === 'delivery' && !state.settings.offerDelivery ? 'pickup' : mode;

  // Real demand map from collected demo orders
  const itemSoldCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of state.orders) {
      if (o.status === 'cancelled') continue;
      for (const li of o.items) {
        counts.set(li.itemId, (counts.get(li.itemId) ?? 0) + li.qty);
      }
    }
    return counts;
  }, [state.orders]);

  const overview = useMemo(
    () => computeDemoOverviewAnalytics(state, lang),
    [state, lang]
  );

  const popularItems = useMemo(() => {
    const topIds = new Set(overview.highDemand.slice(0, 3).map((d) => d.itemId));
    const ranked = state.items
      .filter((it) => !it.deletedAt && topIds.has(it.id))
      .sort(
        (a, b) =>
          (itemSoldCount.get(b.id) ?? 0) - (itemSoldCount.get(a.id) ?? 0)
      );
    return ranked;
  }, [state.items, overview.highDemand, itemSoldCount]);

  const popularSet = useMemo(
    () => new Set(overview.highDemand.slice(0, 4).map((d) => d.itemId)),
    [overview.highDemand]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.items.filter((it) => {
      if (it.deletedAt) return false;
      if (catFilter !== 'all' && it.categoryId !== catFilter) return false;
      if (featureFilter === 'popular' && !popularSet.has(it.id)) return false;
      if (featureFilter === 'best' && !it.isBest) return false;
      if (featureFilter === 'special' && !it.isSpecial) return false;
      if (featureFilter === 'under100') {
        const activePrices = it.variants
          .filter((v) => v.active)
          .map((v) => v.pricePaise);
        const minPrice =
          activePrices.length > 0 ? Math.min(...activePrices) : Infinity;
        if (minPrice > 10000) return false;
      }
      if (q) {
        const localizedName = localizeDemoText(it.name, lang).toLowerCase();
        const localizedDesc = localizeDemoText(it.description, lang).toLowerCase();
        const hay = `${it.name} ${it.description} ${localizedName} ${localizedDesc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.items, catFilter, featureFilter, search, lang, popularSet]);

  const activeOrder: DemoOrder | null = useMemo(
    () => state.orders.find((o) => o.id === activeOrderId) ?? null,
    [state.orders, activeOrderId]
  );

  const cartItemCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotalPaise = cart.reduce(
    (s, l) => s + (l.unitPaise + l.addonPaise) * l.qty,
    0
  );

  const addConfiguredLine = (
    item: StaffMenuItem,
    variantId: string,
    addonIds: string[]
  ) => {
    const activeVariants = item.variants.filter((v) => v.active);
    const v =
      activeVariants.find((x) => x.id === variantId) ?? activeVariants[0];
    if (!v) return;

    const chosenAddons = item.addons
      .filter((a) => a.active && addonIds.includes(a.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    const addonNames = chosenAddons.map((a) => a.name);
    const addonPaise = chosenAddons.reduce((s, a) => s + a.pricePaise, 0);
    const addonKey = chosenAddons.map((a) => a.id).join('+');
    const key = `${item.id}:${v.id}:${addonKey}`;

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
          addonNames,
          addonPaise,
          qty: 1,
        },
      ];
    });
    setToast(t(lang, '{n} added', { n: localizeDemoText(item.name, lang) }));
  };

  const handleItemAddClick = (item: StaffMenuItem) => {
    if (item.soldOut) {
      setToast(
        t(lang, '{n} is sold out', { n: localizeDemoText(item.name, lang) })
      );
      return;
    }
    const activeVariants = item.variants.filter((v) => v.active);
    const activeAddons = item.addons.filter((a) => a.active);
    if (activeVariants.length === 0) return;

    if (activeVariants.length === 1 && activeAddons.length === 0) {
      addConfiguredLine(item, activeVariants[0].id, []);
      return;
    }
    setCustomizingItem(item);
    setSelectedVariantId(activeVariants[0].id);
    setSelectedAddonIds([]);
  };

  const adjustCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const handlePlaceOrder = () => {
    setFormErr(null);
    if (!state.settings.takingOrders) {
      const msg = t(lang, 'The cafe is not taking orders right now.');
      setFormErr(msg);
      setToast(msg);
      return;
    }
    if (cart.length === 0) return;
    if (!guestName.trim()) {
      const msg = t(lang, 'Enter your name.');
      setFormErr(msg);
      setToast(msg);
      return;
    }
    const digits = guestPhone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      const msg = t(lang, 'Enter a valid 10-digit phone number.');
      setFormErr(msg);
      setToast(msg);
      return;
    }
    if (effectiveMode === 'dine_in' && !tableNo.trim()) {
      const msg = t(lang, 'Choose your table.');
      setFormErr(msg);
      setToast(msg);
      return;
    }
    if (effectiveMode === 'delivery' && !address.trim()) {
      const msg = t(lang, 'Enter the address.');
      setFormErr(msg);
      setToast(msg);
      return;
    }
    const { nextState, order } = placeDemoOrder(state, {
      mode: effectiveMode,
      tableNo: effectiveMode === 'dine_in' ? tableNo.trim() : null,
      guestName: guestName.trim(),
      guestPhone: digits,
      address: effectiveMode === 'delivery' ? address.trim() : null,
      note: orderNote.trim() || null,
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
    });
    setState(nextState);
    setCart([]);
    setOrderNote('');
    setFormErr(null);
    setActiveOrderId(order.id);
    setToast(`${t(lang, 'Order sent')} #${order.token}`);
  };

  const handleGuestCancel = () => {
    if (!activeOrder || activeOrder.status !== 'new') return;
    const res = cancelDemoOrderAsGuest(state, activeOrder.id);
    if (!res.ok) {
      setToast(t(lang, 'Already moved'));
      return;
    }
    setState(res.nextState);
    setToast(t(lang, 'Cancelled'));
  };

  const handleBooking = () => {
    setBkErr(null);
    if (!bkName.trim()) {
      const msg = t(lang, 'Enter your name.');
      setBkErr(msg);
      setToast(msg);
      return;
    }
    const digits = bkPhone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      const msg = t(lang, 'Enter a valid 10-digit phone number.');
      setBkErr(msg);
      setToast(msg);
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
          bookingTime: bkTime.trim() || '19:30',
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...state.bookings,
      ],
    };
    saveDemoState(next);
    setState(next);
    setBkName('');
    setBkPhone('');
    setToast(t(lang, 'Table request sent'));
  };

  const resetFilters = () => {
    setSearch('');
    setFeatureFilter('all');
    setCatFilter('all');
  };

  const jumpToSection = (id: string, nextCat?: string) => {
    if (nextCat !== undefined) {
      setCatFilter(nextCat);
      setFeatureFilter('all');
    }
    setDrawerOpen(false);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const customVariant =
    customizingItem?.variants.find((v) => v.id === selectedVariantId) ??
    customizingItem?.variants.find((v) => v.active);
  const customAddonsTotal =
    customizingItem?.addons
      .filter((a) => a.active && selectedAddonIds.includes(a.id))
      .reduce((s, a) => s + a.pricePaise, 0) ?? 0;
  const customTotal = (customVariant?.pricePaise ?? 0) + customAddonsTotal;

  const activeDishCount = state.items.filter((i) => !i.deletedAt).length;
  useScrollProgress();
  useScrollReveal(`${featureFilter}-${catFilter}-${search}`);

  return (
    <div
      style={DEMO_THEME_VARS[theme]}
      data-demo-theme={theme}
      className="relative min-h-screen overflow-x-hidden bg-[var(--bg)] text-[var(--ink)]"
    >
      <FloatingScrollFoods slug={theme === 'light' ? 'mauli' : 'bombay'} />
      {/* Demo Mode Notice Strip */}
      <div className="border-b border-[var(--line)] bg-[var(--soft2)] px-4 py-1.5 text-xs text-[var(--ink)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            {t(lang, 'Demo mode — changes stay in this browser')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(['en', 'hi', 'mr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-[44px] rounded-lg px-3 py-1 font-bold uppercase ${
                  lang === l
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                }`}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => toggleTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-pressed={theme === 'light'}
              className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
            >
              {t(lang, 'Theme')}:{' '}
              {theme === 'light' ? t(lang, 'Light') : t(lang, 'Dark')}
            </button>
            <button
              type="button"
              onClick={() => {
                setState(resetDemoState());
                setCart([]);
                setActiveOrderId(null);
                resetFilters();
                setFormErr(null);
                setToast(t(lang, 'Demo data reset'));
              }}
              className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
            >
              {t(lang, 'Reset demo data')}
            </button>
            <Link
              href="/demo/admin"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--acc)] px-3 py-1 font-bold text-[var(--onacc)]"
            >
              {t(lang, 'Demo Admin')}
            </Link>
          </div>
        </div>
      </div>

      {/* Sticky Editorial Top Nav with Top-Right Menu Trigger */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--main)] text-sm font-black text-[var(--onmain)]">
              DC
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{t(lang, 'Demo Cafe')}</p>
              <p className="truncate text-[11px] text-[var(--mut)]">
                {state.settings.takingOrders
                  ? t(lang, 'Open now')
                  : t(lang, 'Not taking orders right now')}
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-4 text-sm font-semibold md:flex">
            <button
              type="button"
              onClick={() => jumpToSection('demo-popular')}
              className="min-h-[40px] hover:text-[var(--acc)]"
            >
              {t(lang, 'Most popular')}
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('demo-menu')}
              className="min-h-[40px] hover:text-[var(--acc)]"
            >
              {t(lang, 'Explore menu')}
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('demo-cart')}
              className="min-h-[40px] hover:text-[var(--acc)]"
            >
              {t(lang, 'Cart')}
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('demo-booking')}
              className="min-h-[40px] hover:text-[var(--acc)]"
            >
              {t(lang, 'Book a table')}
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToSection('demo-cart')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--main)] px-3 text-xs font-bold text-[var(--onmain)]"
            >
              <span>{t(lang, 'Cart')}</span>
              {cartItemCount > 0 && (
                <span className="rounded-full bg-[var(--night)] px-1.5 py-0.5 text-[11px] text-white">
                  {cartItemCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--ink)]"
            >
              <span aria-hidden="true">☰</span>
              <span>{t(lang, 'Menu')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 p-4 pb-20">
        {/* Hero Section with Food Photography Behind Cafe Name + Bullets */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#160d08] text-[#fff8f0] shadow-2xl">
          <img
            src="/menu/disc_bombay.webp"
            alt={t(lang, 'Demo Cafe')}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(108deg, rgba(16,10,7,0.94) 0%, rgba(16,10,7,0.78) 54%, rgba(16,10,7,0.38) 100%)',
            }}
          />
          <FloatingToppings slug={theme === 'light' ? 'mauli' : 'bombay'} />

          <div className="hero-enter relative z-10 grid gap-6 p-6 sm:p-10 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-[#f3c994] backdrop-blur-sm">
                <span aria-hidden="true">•</span>
                <span>
                  {t(lang, 'Freshly prepared')} · {t(lang, 'Dine in')} ·{' '}
                  {t(lang, 'Pickup')} · {t(lang, 'Delivery')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <h1
                  className="text-4xl font-bold tracking-wide text-[#fff8f0] sm:text-6xl"
                  style={{
                    fontFamily:
                      lang === 'en' ? 'var(--font-anton)' : 'var(--font-hind)',
                  }}
                >
                  {t(lang, 'Demo Cafe')}
                </h1>
                <span className="rounded-full border border-[#ebb264]/50 bg-[#ebb264]/20 px-3 py-1 text-xs font-bold text-[#f3c994]">
                  {t(lang, 'Sample data')}
                </span>
              </div>

              <p className="max-w-xl text-sm text-[#e8d9c8] sm:text-base">
                {t(lang, 'Hot from the oven, fast to your table.')}
              </p>

              <ul className="flex flex-wrap gap-2.5 text-xs font-semibold">
                <li className="rounded-xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-sm">
                  • {activeDishCount} {t(lang, 'Dishes')}
                </li>
                <li className="rounded-xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-sm">
                  • {overview.totalOrdersAllTime} {t(lang, 'orders')}
                </li>
                <li className="rounded-xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur-sm">
                  •{' '}
                  {state.settings.takingOrders
                    ? t(lang, 'Open now')
                    : t(lang, 'Not taking orders right now')}
                </li>
              </ul>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-menu')}
                  className="min-h-[44px] rounded-xl bg-[#ebb264] px-5 text-sm font-bold text-[#160d08] transition-transform active:scale-[0.97]"
                >
                  {t(lang, 'Explore menu')} →
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-popular')}
                  className="min-h-[44px] rounded-xl border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm"
                >
                  {t(lang, 'Most popular')}
                </button>
              </div>
            </div>

            {/* Right Visual Showcase Pill in Hero on Desktop */}
            {popularItems[0] && (
              <div className="hidden rounded-2xl border border-white/15 bg-black/45 p-3 backdrop-blur-md lg:col-span-4 lg:block">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#f3c994]">
                  • {t(lang, 'Most popular')}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  {popularItems[0].photo && (
                    <img
                      src={popularItems[0].photo}
                      alt={localizeDemoText(popularItems[0].name, lang)}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-white">
                      {localizeDemoText(popularItems[0].name, lang)}
                    </p>
                    <p className="text-xs text-[#e8d9c8]">
                      {itemSoldCount.get(popularItems[0].id) ?? 0}{' '}
                      {t(lang, 'Ordered')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Active Live Order Tracker */}
        {activeOrder && (
          <Card className="space-y-3 border-[var(--acc)] bg-[var(--card)] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--mut)]">
                  {t(lang, 'Token')} #{activeOrder.token} ·{' '}
                  {getDemoModeLabel(lang, activeOrder.mode)}
                  {activeOrder.tableNo
                    ? ` · ${t(lang, 'Table {n}', { n: activeOrder.tableNo })}`
                    : ''}
                </p>
                <h2 className="text-xl font-bold">
                  {getDemoOrderStatusLabel(lang, activeOrder.status, true)}
                </h2>
                <p className="text-xs text-[var(--mut)]">
                  {getOrderStatusSubtitle(lang, activeOrder.status)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="rounded-xl bg-[var(--soft2)] px-3 py-1.5 text-sm font-bold text-[var(--main)]">
                  {lang === 'en' ? 'Code' : t(lang, 'Order code')}:{' '}
                  {activeOrder.code}
                </span>
                <span className="text-xs text-[var(--mut)]">
                  {activeOrder.paidAt
                    ? t(lang, 'Paid')
                    : activeOrder.payMethod === 'upi'
                      ? t(lang, 'UPI')
                      : t(lang, 'Pay at counter')}
                </span>
              </div>
            </div>
            <CookingPan
              status={
                activeOrder.status === 'new'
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
            {activeOrder.note && (
              <p className="text-xs text-[var(--mut)]">
                {t(lang, 'Note for the kitchen')}:{' '}
                {localizeDemoText(activeOrder.note, lang)}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {activeOrder.status === 'new' && (
                <Button variant="danger" onClick={handleGuestCancel}>
                  {t(lang, 'Cancel order')}
                </Button>
              )}
              {(activeOrder.status === 'done' ||
                activeOrder.status === 'cancelled') && (
                <Button
                  variant="primary"
                  onClick={() => setActiveOrderId(null)}
                >
                  {t(lang, 'Order again')}
                </Button>
              )}
            </div>
          </Card>
        )}

        {/* Most Popular Showcase Section */}
        {popularItems.length > 0 && (
          <section id="demo-popular" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--acc)]">
                  • {t(lang, 'Everyone orders these')}
                </p>
                <h2 className="text-2xl font-bold">{t(lang, 'Most popular')}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFeatureFilter('popular');
                  setCatFilter('all');
                  jumpToSection('demo-menu');
                }}
                className="min-h-[40px] text-sm font-semibold text-[var(--acc)] hover:underline"
              >
                {t(lang, 'View all')} →
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {popularItems.map((item, idx) => {
                const activeVars = item.variants.filter((v) => v.active);
                const minPrice =
                  activeVars.length > 0
                    ? Math.min(...activeVars.map((v) => v.pricePaise))
                    : null;
                const soldTotal = itemSoldCount.get(item.id) ?? 0;
                const displayName = localizeDemoText(item.name, lang);
                const displayDesc = localizeDemoText(item.description, lang);

                return (
                  <Card
                    key={`pop-${item.id}`}
                    data-reveal
                    style={{ transitionDelay: `${Math.min(idx * 55, 220)}ms` }}
                    className="dish-card-interactive group flex flex-col overflow-hidden border-[var(--line)] bg-[var(--card)] p-0 shadow-md"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--soft2)] sm:aspect-[4/3]">
                      {item.photo && (
                        <img
                          src={item.photo}
                          alt={displayName}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold text-[#f3c994] backdrop-blur-sm">
                        {soldTotal} {t(lang, 'Ordered')}
                      </span>
                      {minPrice !== null && (
                        <span className="absolute bottom-3 right-3 rounded-xl bg-[var(--main)] px-2.5 py-1 text-xs font-bold text-[var(--onmain)] shadow">
                          {formatPaise(minPrice, lang)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                      <div>
                        <h3 className="text-lg font-bold">{displayName}</h3>
                        <p className="mt-0.5 text-xs text-[var(--mut)]">
                          {displayDesc}
                        </p>
                      </div>
                      <Button
                        variant="accent"
                        className="w-full"
                        disabled={item.soldOut || !hydrated}
                        onClick={() => handleItemAddClick(item)}
                      >
                        {item.soldOut ? t(lang, 'Sold out') : t(lang, 'Add')}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* Full Photo Menu Grid */}
        <section id="demo-menu" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'Search the menu')}
                aria-label={t(lang, 'Search the menu')}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-base text-[var(--ink)] placeholder:text-[var(--mut)]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all', t(lang, 'All')],
                  ['popular', t(lang, 'Most popular')],
                  ['best', t(lang, 'Bestsellers')],
                  ['special', t(lang, "Today's special")],
                  ['under100', t(lang, 'Under ₹100')],
                ] as const
              ).map(([fid, label]) => (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setFeatureFilter(fid)}
                  className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
                    featureFilter === fid
                      ? 'bg-[var(--acc)] text-[var(--onacc)]'
                      : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
                catFilter === 'all'
                  ? 'bg-[var(--main)] text-[var(--onmain)]'
                  : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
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
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                }`}
              >
                {localizeDemoText(c.name, lang)}
              </button>
            ))}
          </div>

          {visibleItems.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-3 border-[var(--line)] bg-[var(--card)] py-8 text-center">
              <p className="font-semibold text-[var(--mut)]">
                {t(lang, 'Nothing matches')}
              </p>
              <Button variant="primary" onClick={resetFilters}>
                {t(lang, 'Clear filters')}
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item, idx) => {
                const activeVars = item.variants.filter((v) => v.active);
                const activeAddons = item.addons.filter((a) => a.active);
                const minPrice =
                  activeVars.length > 0
                    ? Math.min(...activeVars.map((v) => v.pricePaise))
                    : null;
                const hasChoices =
                  activeVars.length > 1 || activeAddons.length > 0;
                const displayName = localizeDemoText(item.name, lang);
                const displayDesc = localizeDemoText(item.description, lang);
                const soldCount = itemSoldCount.get(item.id) ?? 0;

                return (
                  <Card
                    key={item.id}
                    data-reveal
                    style={{ transitionDelay: `${Math.min(idx * 45, 225)}ms` }}
                    className="dish-card-interactive group flex min-w-0 flex-col overflow-hidden border-[var(--line)] bg-[var(--card)] p-0 shadow-sm"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--soft2)] sm:aspect-[4/3]">
                      {item.photo && (
                        <img
                          src={item.photo}
                          alt={displayName}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      {(item.isBest || item.isSpecial) && (
                        <div className="absolute left-3 top-3 flex flex-wrap gap-1 text-[11px] font-bold">
                          {item.isBest && (
                            <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[#f3c994] backdrop-blur-sm">
                              {t(lang, 'Bestseller')}
                            </span>
                          )}
                          {item.isSpecial && (
                            <span className="rounded-full bg-[var(--acc)] px-2.5 py-0.5 text-[var(--onacc)]">
                              {t(lang, 'Special')}
                            </span>
                          )}
                        </div>
                      )}
                      {minPrice !== null && (
                        <span className="absolute bottom-3 right-3 rounded-xl bg-[var(--card)]/90 px-2.5 py-1 text-xs font-bold text-[var(--main)] shadow backdrop-blur-sm">
                          {activeVars.length > 1 ? `${t(lang, 'from')} ` : ''}
                          {formatPaise(minPrice, lang)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold">{displayName}</h3>
                          {soldCount > 0 && (
                            <span className="shrink-0 text-[11px] font-semibold text-[var(--mut)]">
                              {soldCount} {t(lang, 'Sold')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--mut)]">{displayDesc}</p>
                        <div className="flex flex-wrap gap-1 pt-0.5 text-[11px] text-[var(--mut)]">
                          {item.isVeg === true && <span>{t(lang, 'Veg')}</span>}
                          {item.hasJain === true && <span>· {t(lang, 'Jain')}</span>}
                          {item.hasEgg === true && <span>· {t(lang, 'Egg')}</span>}
                          {item.hasNuts === true && <span>· {t(lang, 'Nuts')}</span>}
                          {item.hasMilk === true && <span>· {t(lang, 'Milk')}</span>}
                        </div>
                      </div>

                      <Button
                        variant="accent"
                        className="w-full"
                        disabled={item.soldOut || !hydrated}
                        onClick={() => handleItemAddClick(item)}
                      >
                        {item.soldOut
                          ? t(lang, 'Sold out')
                          : hasChoices
                            ? `${t(lang, 'Add')} · ${t(lang, 'Customize')}`
                            : t(lang, 'Add')}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Cart / Checkout */}
        <section id="demo-cart">
          {cart.length === 0 ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--line)] bg-[var(--card)]">
              <div>
                <h2 className="text-lg font-bold">{t(lang, 'Cart')}</h2>
                <p className="text-sm text-[var(--mut)]">
                  {t(lang, 'Your order is empty')}
                </p>
              </div>
              <a
                href="#demo-menu"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm font-semibold"
              >
                {t(lang, 'See the menu')}
              </a>
            </Card>
          ) : (
            <Card className="space-y-4 border-[var(--acc)] bg-[var(--card)] shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  {t(lang, 'Cart')} ({formatPaise(cartTotalPaise, lang)})
                </h2>
                <span className="text-xs text-[var(--mut)]">
                  {cartItemCount} {t(lang, 'Items')}
                </span>
              </div>

              <div className="space-y-2 text-sm">
                {cart.map((l) => {
                  const itemLabel = localizeDemoText(l.itemName, lang);
                  const variantLabel = localizeDemoText(l.variantName, lang);
                  return (
                    <div
                      key={l.key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {itemLabel} ({variantLabel})
                        </p>
                        {l.addonNames.length > 0 && (
                          <p className="text-xs text-[var(--mut)]">
                            +{' '}
                            {l.addonNames
                              .map((a) => localizeDemoText(a, lang))
                              .join(', ')}
                          </p>
                        )}
                        <p className="text-xs font-bold text-[var(--main)]">
                          {formatPaise((l.unitPaise + l.addonPaise) * l.qty, lang)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustCartQty(l.key, -1)}
                          aria-label={`${t(lang, 'Less')} ${itemLabel}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] font-bold"
                        >
                          −
                        </button>
                        <span className="min-w-[24px] text-center font-bold">
                          {l.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCartQty(l.key, 1)}
                          aria-label={`${t(lang, 'More')} ${itemLabel}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] font-bold"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCartQty(l.key, -l.qty)}
                          className="min-h-[44px] rounded-xl border border-[var(--line)] px-2.5 text-xs font-semibold text-[var(--red)]"
                        >
                          {t(lang, 'Remove')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                {(['dine_in', 'pickup', 'delivery'] as const).map((m) => {
                  const disabled =
                    m === 'delivery' && !state.settings.offerDelivery;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled}
                      onClick={() => setMode(m)}
                      className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold disabled:opacity-40 ${
                        effectiveMode === m
                          ? 'bg-[var(--main)] text-[var(--onmain)]'
                          : 'border border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      {getDemoModeLabel(lang, m)}
                    </button>
                  );
                })}
              </div>

              {effectiveMode === 'dine_in' && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--mut)]">
                    {t(lang, 'Table')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_TABLES.map((tb) => (
                      <button
                        key={tb}
                        type="button"
                        onClick={() => setTableNo(tb)}
                        className={`min-h-[44px] min-w-[44px] rounded-xl px-3 text-sm font-bold ${
                          tableNo === tb
                            ? 'bg-[var(--acc)] text-[var(--onacc)]'
                            : 'border border-[var(--line)] bg-[var(--bg)]'
                        }`}
                      >
                        {t(lang, 'Table {n}', { n: tb })}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={t(lang, 'Name')}
                  aria-label={t(lang, 'Name')}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
                />
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder={t(lang, 'Phone')}
                  aria-label={t(lang, 'Phone')}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
                />
                {effectiveMode === 'dine_in' && (
                  <input
                    type="text"
                    value={tableNo}
                    onChange={(e) => setTableNo(e.target.value)}
                    placeholder={t(lang, 'Table')}
                    aria-label={t(lang, 'Table')}
                    className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
                  />
                )}
                {effectiveMode === 'delivery' && (
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t(lang, 'Address')}
                    aria-label={t(lang, 'Address')}
                    className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
                  />
                )}
                <input
                  type="text"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder={`${t(lang, 'Note for the kitchen')} (${t(lang, 'Less spicy, no plastic')})`}
                  aria-label={t(lang, 'Note for the kitchen')}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base sm:col-span-2"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['upi', t(lang, 'UPI')],
                      ['cash', t(lang, 'Pay at counter')],
                    ] as const
                  ).map(([p, label]) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPayMethod(p)}
                      className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
                        payMethod === p
                          ? 'bg-[#2eb872] text-[#0c1a12]'
                          : 'border border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {payMethod === 'upi' && (
                  <p className="text-xs text-[var(--mut)]">
                    {t(lang, 'UPI payment is off in the demo')}
                  </p>
                )}
              </div>

              {formErr && (
                <p role="alert" className="text-sm font-semibold text-[var(--red)]">
                  {formErr}
                </p>
              )}

              <Button variant="accent" onClick={handlePlaceOrder}>
                {t(lang, 'Place order')} · {formatPaise(cartTotalPaise, lang)}
              </Button>
            </Card>
          )}
        </section>

        {/* Table Booking */}
        <section id="demo-booking">
          <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
            <h2 className="text-lg font-bold">{t(lang, 'Book a table')}</h2>
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={bkName}
                onChange={(e) => setBkName(e.target.value)}
                placeholder={t(lang, 'Name')}
                aria-label={t(lang, 'Name')}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
              <input
                type="tel"
                value={bkPhone}
                onChange={(e) => setBkPhone(e.target.value)}
                placeholder={t(lang, 'Phone')}
                aria-label={t(lang, 'Phone')}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={bkParty}
                onChange={(e) => setBkParty(e.target.value)}
                placeholder={t(lang, 'Guests')}
                aria-label={t(lang, 'Guests')}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
              <input
                type="text"
                value={bkTime}
                onChange={(e) => setBkTime(e.target.value)}
                placeholder="19:30"
                aria-label={t(lang, 'Time')}
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
            </div>
            {bkErr && (
              <p role="alert" className="text-sm font-semibold text-[var(--red)]">
                {bkErr}
              </p>
            )}
            <Button variant="primary" onClick={handleBooking}>
              {t(lang, 'Book a table')}
            </Button>
            {state.bookings.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--line)] pt-3">
                <p className="text-xs font-semibold text-[var(--mut)]">
                  {t(lang, 'Table bookings')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {state.bookings.slice(0, 3).map((b) => (
                    <span
                      key={b.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                    >
                      {b.guestName} ({b.partySize}) · {b.bookingTime} ·{' '}
                      <strong className="text-[var(--main)]">
                        {getDemoBookingStatusLabel(lang, b.status)}
                      </strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </section>
      </main>

      {/* Top-Right Menu Slide-Over Drawer (opens on the right hand side) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'Quick menu')}
        >
          <div
            className="flex-1"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="flex h-full w-full max-w-xs flex-col justify-between overflow-y-auto border-l border-[var(--line)] bg-[var(--card)] p-5 shadow-2xl sm:max-w-sm">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--acc)]">
                    {t(lang, 'Quick menu')}
                  </p>
                  <p className="text-lg font-bold">{t(lang, 'Demo Cafe')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold"
                >
                  {t(lang, 'Close')}
                </button>
              </div>

              {/* Section shortcuts */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-popular')}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[var(--soft2)] px-3.5 text-left text-sm font-bold text-[var(--ink)]"
                >
                  <span>{t(lang, 'Most popular')}</span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-menu', 'all')}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[var(--bg)] px-3.5 text-left text-sm font-semibold hover:bg-[var(--soft2)]"
                >
                  <span>{t(lang, 'Explore menu')}</span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-cart')}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[var(--bg)] px-3.5 text-left text-sm font-semibold hover:bg-[var(--soft2)]"
                >
                  <span>
                    {t(lang, 'Cart')} ({cartItemCount})
                  </span>
                  <span>→</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('demo-booking')}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[var(--bg)] px-3.5 text-left text-sm font-semibold hover:bg-[var(--soft2)]"
                >
                  <span>{t(lang, 'Book a table')}</span>
                  <span>→</span>
                </button>
              </div>

              {/* Categories jump list */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--mut)]">
                  {t(lang, 'Categories')}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {state.categories.map((c) => {
                    const count = state.items.filter(
                      (i) => !i.deletedAt && i.categoryId === c.id
                    ).length;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => jumpToSection('demo-menu', c.id)}
                        className="flex min-h-[40px] items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-left text-xs font-semibold hover:border-[var(--acc)]"
                      >
                        <span>{localizeDemoText(c.name, lang)}</span>
                        <span className="text-[var(--mut)]">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mini Photo Highlights */}
              {popularItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--mut)]">
                    {t(lang, 'Most popular')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {popularItems.slice(0, 3).map((it) => (
                      <button
                        key={`dr-${it.id}`}
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          handleItemAddClick(it);
                        }}
                        className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg)] text-left"
                      >
                        {it.photo && (
                          <img
                            src={it.photo}
                            alt={localizeDemoText(it.name, lang)}
                            className="aspect-square w-full object-cover"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2 border-t border-[var(--line)] pt-4">
              <div className="flex gap-2">
                {(['dark', 'light'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleTheme(m)}
                    className={`min-h-[40px] flex-1 rounded-xl text-xs font-bold ${
                      theme === m
                        ? 'bg-[var(--main)] text-[var(--onmain)]'
                        : 'border border-[var(--line)] bg-[var(--bg)]'
                    }`}
                  >
                    {m === 'light' ? t(lang, 'Light') : t(lang, 'Dark')}
                  </button>
                ))}
              </div>
              <Link
                href="/demo/admin"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--acc)] text-sm font-bold text-[var(--onacc)]"
              >
                {t(lang, 'Demo Admin')} →
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Customization Modal with Dish Photo Preview */}
      {customizingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-customize-title"
        >
          <Card className="w-full max-w-md space-y-4 overflow-hidden border-[var(--acc)] bg-[var(--card)]">
            {customizingItem.photo && (
              <div className="-mx-4 -mt-4 aspect-[16/9] w-[calc(100%+2rem)] overflow-hidden bg-[var(--soft2)]">
                <img
                  src={customizingItem.photo}
                  alt={localizeDemoText(customizingItem.name, lang)}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="demo-customize-title" className="text-lg font-bold">
                  {localizeDemoText(customizingItem.name, lang)}
                </h2>
                <p className="text-xs text-[var(--mut)]">
                  {localizeDemoText(customizingItem.description, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingItem(null)}
                className="min-h-[44px] rounded-xl border border-[var(--line)] px-3 text-xs font-semibold"
              >
                {t(lang, 'Close')}
              </button>
            </div>

            {customizingItem.variants.filter((v) => v.active).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--mut)]">
                  {t(lang, 'Choose one')}
                </p>
                <div className="space-y-1.5">
                  {customizingItem.variants
                    .filter((v) => v.active)
                    .map((v) => (
                      <label
                        key={v.id}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="demo-variant"
                            checked={selectedVariantId === v.id}
                            onChange={() => setSelectedVariantId(v.id)}
                          />
                          {localizeDemoText(v.name, lang)}
                        </span>
                        <span className="font-bold text-[var(--main)]">
                          {formatPaise(v.pricePaise, lang)}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            )}

            {customizingItem.addons.filter((a) => a.active).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--mut)]">
                  {t(lang, 'Add something')}
                </p>
                <div className="space-y-1.5">
                  {customizingItem.addons
                    .filter((a) => a.active)
                    .map((a) => {
                      const checked = selectedAddonIds.includes(a.id);
                      return (
                        <label
                          key={a.id}
                          className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedAddonIds((prev) =>
                                  e.target.checked
                                    ? [...prev, a.id]
                                    : prev.filter((id) => id !== a.id)
                                )
                              }
                            />
                            {localizeDemoText(a.name, lang)}
                          </span>
                          <span className="font-semibold text-[var(--mut)]">
                            +{formatPaise(a.pricePaise, lang)}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}

            <Button
              variant="accent"
              className="w-full"
              onClick={() => {
                if (!customizingItem || !customVariant) return;
                addConfiguredLine(
                  customizingItem,
                  customVariant.id,
                  selectedAddonIds
                );
                setCustomizingItem(null);
              }}
            >
              {t(lang, 'Add to order, {p}', {
                p: formatPaise(customTotal, lang),
              })}
            </Button>
          </Card>
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
