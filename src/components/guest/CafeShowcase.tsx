'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { createBookingAction, placeOrderAction } from '@/app/[cafe]/actions';
import { DripDivider } from '@/components/motion/DripDivider';
import {
  FloatingScrollFoods,
  FloatingToppings,
} from '@/components/motion/FloatingToppings';
import { FlyToCart, type FlyRequest } from '@/components/motion/FlyToCart';
import { Marquee } from '@/components/motion/Marquee';
import { SpinningDisc } from '@/components/motion/SpinningDisc';
import { Splash } from '@/components/motion/Splash';
import { useScrollReveal } from '@/components/motion/useScrollReveal';
import { BottomBar } from '@/components/ui/BottomBar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Segmented';
import { Sheet } from '@/components/ui/Sheet';
import { Stepper } from '@/components/ui/Stepper';
import { Toast } from '@/components/ui/Toast';
import Link from 'next/link';
import { TopBar } from '@/components/ui/TopBar';
import {
  saveGuestOrderRecord,
  saveGuestTableContext,
} from '@/lib/guest-storage';
import { makeCartLineKey, reconcileCart, type CartLine } from '@/lib/cart';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { CafeMenuData, MenuItem } from '@/server/menu';
import type { CafeTheme } from '@/themes/types';

export interface CafeShowcaseProps {
  theme: CafeTheme;
  menu: CafeMenuData;
  lang: Lang;
  initialTable: number | null;
  initialTableSig: string | null;
  labels: Record<string, string>;
  demoMode?: boolean;
  demoAdminHref?: string;
  onDemoPlaceOrder?: (payload: {
    mode: 'dine_in' | 'pickup' | 'delivery';
    pay: 'counter' | 'upi';
    tableNo: string | null;
    guestName: string;
    guestPhone: string;
    address: string | null;
    note: string | null;
    totalPaise: number;
    items: Array<{
      itemId: string;
      itemName: string;
      variantName: string;
      qty: number;
      unitPaise: number;
      lineTotalPaise: number;
      addons: string[];
    }>;
  }) => { token: number; code: string };
  onDemoBookTable?: (payload: {
    guestName: string;
    guestPhone: string;
    partySize: number;
    bookingTime: string;
  }) => void;
}

type FilterMode = 'all' | 'best' | 'special' | 'under100' | 'fav';

function safeRandomUuid(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  }
  return '00000000-0000-4000-8000-000000000000';
}

export function CafeShowcase({
  theme,
  menu,
  lang,
  initialTable,
  initialTableSig,
  labels,
  demoMode = false,
  demoAdminHref,
  onDemoPlaceOrder,
  onDemoBookTable,
}: CafeShowcaseProps) {
  const router = useRouter();
  const hasSignedTable = initialTable !== null && initialTableSig !== null;
  const cartStorageKey = `alandi_cart_${theme.slug}`;
  const favStorageKey = `alandi_fav_${theme.slug}`;

  const [cart, setCart] = useState<CartLine[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [flyReq, setFlyReq] = useState<FlyRequest | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);

  // Order form state
  const [idemKey, setIdemKey] = useState<string>(() => safeRandomUuid());
  const [mode, setMode] = useState<'dine_in' | 'pickup' | 'delivery'>(
    hasSignedTable ? 'dine_in' : 'pickup'
  );
  const [tableNo] = useState<number>(initialTable ?? 1);
  const [tableConfirmed, setTableConfirmed] = useState<boolean>(!hasSignedTable);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<'counter' | 'upi'>('counter');
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Booking form state
  const [bookDate, setBookDate] = useState('');
  const [bookTime, setBookTime] = useState('19:00');
  const [bookGuests, setBookGuests] = useState(2);
  const [bookName, setBookName] = useState('');
  const [bookPhone, setBookPhone] = useState('');
  const [bookMsg, setBookMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedCart = window.localStorage.getItem(cartStorageKey);
        if (savedCart) setCart(JSON.parse(savedCart) as CartLine[]);
        const savedFavs = window.localStorage.getItem(favStorageKey);
        if (savedFavs) setFavs(JSON.parse(savedFavs) as string[]);
      } catch {
        // Ignore storage failures
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [cartStorageKey, favStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart, hydrated, cartStorageKey]);

  useEffect(() => {
    if (initialTable && initialTableSig) {
      saveGuestTableContext(theme.slug, {
        tableNo: initialTable,
        sig: initialTableSig,
      });
    }
  }, [theme.slug, initialTable, initialTableSig]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(favStorageKey, JSON.stringify(favs));
    } catch {
      // Ignore
    }
  }, [favs, hydrated, favStorageKey]);

  const reconciled = useMemo(() => reconcileCart(cart, menu.items), [cart, menu.items]);
  const totalQty = useMemo(
    () => cart.reduce((sum, l) => sum + l.qty, 0),
    [cart]
  );

  const deliveryFee =
    mode === 'delivery' && menu.deliveryOn ? menu.deliveryFeePaise : 0;
  const grandTotalPaise = reconciled.subtotalPaise + deliveryFee;

  const bestSellers = useMemo(
    () => menu.items.filter((item) => item.isBest),
    [menu.items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.items.filter((item) => {
      if (filter === 'best' && !item.isBest) return false;
      if (filter === 'special' && !item.isSpecial) return false;
      if (filter === 'fav' && !favs.includes(item.id)) return false;
      if (filter === 'under100') {
        const min = Math.min(...item.variants.map((v) => v.pricePaise));
        if (min >= 10000) return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.variants.some((v) => v.name.toLowerCase().includes(q))
      );
    });
  }, [menu.items, filter, favs, search]);

  const groupedCategories = useMemo(() => {
    return menu.categories
      .map((cat) => ({
        name: cat,
        items: filteredItems.filter((i) => i.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [menu.categories, filteredItems]);

  useScrollReveal(`${filter}-${search}-${groupedCategories.length}`);

  const cssVars = {
    '--bg': theme.colors.bg,
    '--card': theme.colors.card,
    '--ink': theme.colors.ink,
    '--mut': theme.colors.mut,
    '--line': theme.colors.line,
    '--soft2': theme.colors.soft2,
    '--main': theme.colors.main,
    '--onmain': theme.colors.onMain,
    '--acc': theme.colors.acc,
    '--onacc': theme.colors.onAcc,
    '--btn': theme.colors.btn,
    '--onbtn': theme.colors.onBtn,
    '--night': theme.colors.night,
    '--mq': theme.colors.mqBg,
    '--mqi': theme.colors.mqInk,
    colorScheme: theme.colorScheme,
  } as React.CSSProperties;

  const toggleFav = (id: string) => {
    setFavs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openItem = (item: MenuItem) => {
    if (item.soldOut) return;
    setSelectedItem(item);
    setVariantIdx(0);
    setSelectedAddons([]);
  };

  const handleAddFromSheet = (e: MouseEvent<HTMLButtonElement>) => {
    if (!selectedItem) return;
    const variant = selectedItem.variants[variantIdx] ?? selectedItem.variants[0];
    if (!variant) return;

    const chosenAddons = selectedItem.addons.filter((a) =>
      selectedAddons.includes(a.id)
    );
    const unitPaise =
      variant.pricePaise +
      chosenAddons.reduce((acc, a) => acc + a.pricePaise, 0);
    const key = makeCartLineKey(
      selectedItem.id,
      variant.id,
      chosenAddons.map((a) => a.id)
    );
    const options = [
      selectedItem.variants.length > 1 ? variant.name : '',
      ...chosenAddons.map((a) => a.name),
    ]
      .filter(Boolean)
      .join(', ');

    setCart((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(20, copy[idx].qty + 1) };
        return copy;
      }
      return [
        ...prev,
        {
          key,
          itemId: selectedItem.id,
          variantId: variant.id,
          addonIds: chosenAddons.map((a) => a.id),
          qty: 1,
          displayUnitPaise: unitPaise,
          displayName: selectedItem.name,
          displayOptions: options,
          photo: selectedItem.photo,
        },
      ];
    });

    const rect = e.currentTarget.getBoundingClientRect();
    setFlyReq({
      id: Date.now(),
      src: selectedItem.photo,
      fromRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
    setToastMsg((labels['{n} added'] ?? '{n} added').replace('{n}', selectedItem.name));
    setSelectedItem(null);
    window.setTimeout(() => setToastMsg(null), 2400);
  };

  const handlePlaceOrder = async () => {
    setOrderError(null);
    if (mode === 'dine_in' && !tableConfirmed) {
      setOrderError((labels['Confirm table {n}'] ?? 'Confirm table {n}').replace('{n}', String(tableNo)));
      return;
    }

    // If prices changed in live menu, sync display prices first and require confirmation
    if (reconciled.hasPriceChanges) {
      setCart((prev) =>
        prev.map((l) => {
          const rec = reconciled.lines.find((r) => r.key === l.key);
          return rec ? { ...l, displayUnitPaise: rec.currentUnitPaise } : l;
        })
      );
      setOrderError(labels['Price updated. Review new total before placing.']);
      return;
    }

    if (demoMode && onDemoPlaceOrder) {
      if (mode !== 'dine_in' && !guestName.trim()) {
        setOrderError(labels['Enter your name.']);
        return;
      }
      if (mode === 'delivery' && !address.trim()) {
        setOrderError(labels['Enter the address.']);
        return;
      }
      const placed = onDemoPlaceOrder({
        mode,
        pay,
        tableNo: mode === 'dine_in' && tableNo ? String(tableNo) : null,
        guestName: guestName.trim() || `Table ${tableNo ?? 1}`,
        guestPhone: guestPhone.trim() || '9999999999',
        address: mode === 'delivery' ? address.trim() : null,
        note: note.trim() || null,
        totalPaise: grandTotalPaise,
        items: reconciled.lines.map((line) => ({
          itemId: line.itemId,
          itemName: line.displayName,
          variantName: line.displayOptions || 'Regular',
          qty: line.qty,
          unitPaise: line.currentUnitPaise,
          lineTotalPaise: line.currentUnitPaise * line.qty,
          addons: [],
        })),
      });
      setCart([]);
      setIdemKey(safeRandomUuid());
      setCartOpen(false);
      setToastMsg(
        `${labels['Order sent'] ?? 'Order sent'} #${placed.token} · ${labels['Order code'] ?? 'Code'}: ${placed.code}`
      );
      window.setTimeout(() => setToastMsg(null), 4500);
      return;
    }

    setPlacing(true);
    const res = await placeOrderAction({
      cafeSlug: theme.slug,
      idemKey,
      mode,
      pay,
      table: mode === 'dine_in' ? tableNo : null,
      tableSig: mode === 'dine_in' ? initialTableSig ?? '' : '',
      name: guestName,
      phone: guestPhone,
      address,
      note,
      lines: cart.map((l) => ({
        item: l.itemId,
        variant: l.variantId,
        addons: l.addonIds,
        qty: l.qty,
      })),
    });
    setPlacing(false);

    if (!res.ok) {
      const errorMap: Record<string, string> = {
        CLOSED: labels['The cafe is not taking orders right now.'],
        SOLD_OUT: `${res.detail ?? ''} — ${labels['Sold out']}`,
        ITEM_GONE: labels['Price updated. Review new total before placing.'],
        MIN_ORDER: labels['Add {p} more for delivery'].replace(
          '{p}',
          formatPaise(Math.max(0, menu.minDeliveryPaise - reconciled.subtotalPaise), lang)
        ),
        BAD_TABLE: labels['Choose your table.'],
        BAD_GUEST: labels['Enter your name.'],
        BAD_ADDRESS: labels['Enter the address.'],
        RATE_LIMITED: labels['Too many attempts. Try again later.'],
      };
      setOrderError(errorMap[res.code] ?? labels['Try again']);
      return;
    }

    saveGuestOrderRecord(theme.slug, {
      trackKey: res.trackKey,
      token: res.token,
      totalPaise: res.totalPaise,
      mode,
      tableNo: mode === 'dine_in' ? tableNo : null,
      createdAt: new Date().toISOString(),
    });
    setCart([]);
    setIdemKey(safeRandomUuid());
    setCartOpen(false);
    router.push(`/${theme.slug}/order/${res.trackKey}`);
  };

  const handleBookTable = async () => {
    setBookMsg(null);
    if (!bookDate || !bookTime) return;
    if (demoMode && onDemoBookTable) {
      if (!bookName.trim()) {
        setBookMsg(labels['Enter your name.']);
        return;
      }
      onDemoBookTable({
        guestName: bookName.trim(),
        guestPhone: bookPhone.trim() || '9999999999',
        partySize: bookGuests,
        bookingTime: bookTime,
      });
      setBookMsg(labels['Table request sent']);
      return;
    }
    const at = new Date(`${bookDate}T${bookTime}:00+05:30`).toISOString();
    const res = await createBookingAction({
      cafeSlug: theme.slug,
      name: bookName,
      phone: bookPhone,
      at,
      guests: bookGuests,
    });
    if (res.ok) {
      setBookMsg(labels['Table request sent']);
    } else {
      setBookMsg(res.code === 'RATE_LIMITED' ? labels['Too many attempts. Try again later.'] : labels['Try again']);
    }
  };

  const renderFoodLabels = (item: MenuItem) => {
    const tags: string[] = [];
    if (item.isVeg === true) tags.push(labels.Veg);
    if (item.hasJain === true) tags.push(labels['Jain option']);
    if (item.hasEgg === true) tags.push(labels['Contains egg']);
    if (item.hasNuts === true) tags.push(labels['Contains nuts']);
    if (item.hasMilk === true) tags.push(labels['Contains milk']);
    if (tags.length === 0) tags.push(labels['Ask the cafe']);
    return tags.join(' · ');
  };

  const activeVariant = selectedItem?.variants[variantIdx] ?? selectedItem?.variants[0];
  const addonSum =
    selectedItem?.addons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((acc, a) => acc + a.pricePaise, 0) ?? 0;
  const sheetTotal = (activeVariant?.pricePaise ?? 0) + addonSum;

  return (
    <div
      data-cafe={theme.slug}
      style={cssVars}
      className="relative min-h-screen bg-[var(--bg)] pb-32 text-[var(--ink)] md:pb-12"
    >
      <Splash theme={theme} skipLabel={labels.Skip} />
      <FlyToCart request={flyReq} onComplete={() => setFlyReq(null)} />
      <FloatingScrollFoods slug={theme.slug} />

      <TopBar
        theme={theme}
        lang={lang}
        basePath={demoMode ? `/demo/${theme.slug}` : undefined}
        homeHref={demoMode ? '/demo/cafes' : '/'}
        onCartClick={demoMode ? () => setCartOpen(true) : undefined}
        labels={{
          language: labels.Language,
          menu: labels.Menu,
          cart: labels.Cart,
          orders: labels.Orders,
          visit: labels.Visit,
          allCafes: labels.All,
        }}
        cartCount={totalQty}
      />

      {demoMode && demoAdminHref ? (
        <div className="border-b border-[var(--line)] bg-[var(--soft2)] px-4 py-1.5 text-xs text-[var(--ink)]">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {labels['Demo mode — changes stay in this browser'] ?? 'Demo mode — changes stay in this browser'}
            </span>
            <Link
              href={demoAdminHref}
              className="inline-flex min-h-[36px] items-center rounded-lg bg-[var(--acc)] px-3 text-xs font-bold text-[var(--onacc)]"
            >
              {labels['Demo Admin'] ?? 'Demo Admin'} →
            </Link>
          </div>
        </div>
      ) : null}

      {!menu.takingOrders ? (
        <div className="border-b border-[var(--line)] bg-[var(--soft2)] px-4 py-2 text-center text-sm font-medium">
          {labels['Not taking orders now. You can still see the menu.']}
        </div>
      ) : null}

      {menu.specialBannerEnabled && menu.specialBannerText?.trim() ? (
        <div
          role="status"
          className="border-b border-[var(--line)] bg-[var(--acc)] px-4 py-2.5 text-center text-sm font-bold text-[var(--onacc)]"
        >
          {menu.specialBannerText}
        </div>
      ) : null}

      {/* Hero */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundColor: theme.colors.heroBg, color: theme.colors.heroInk }}
      >
        <FloatingToppings slug={theme.slug} />

        <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-6 px-4 pb-11 pt-6 md:min-h-[520px] md:grid-cols-[1.05fr_1fr] md:py-8">
          <div className="hero-enter space-y-4">
            <h1
              className="leading-[0.92] tracking-tight"
              style={{
                fontFamily: theme.displayFontVar,
                fontWeight: lang === 'en' ? 400 : 600,
              }}
            >
              {theme.slug === 'bombay' ? (
                <span className="inline-block bg-gradient-to-b from-[#ffe25a] via-[#ff8a1c] to-[#f04a12] bg-clip-text text-[84px] text-transparent md:text-[156px]">
                  {theme.heroTitleTop}
                </span>
              ) : (
                <span className="block text-[64px] md:text-[116px]">
                  {theme.heroTitleTop}
                  <i className="block not-italic text-[#ffb27d]">
                    {theme.heroTitleAccent}
                  </i>
                </span>
              )}
            </h1>

            <div className="flex flex-wrap gap-1.5" style={{ fontFamily: theme.displayFontVar }}>
              {theme.stripLabels.map((lbl, idx) => (
                <span
                  key={lbl}
                  className="-skew-x-8 px-3 py-1.5 text-lg leading-none"
                  style={{
                    backgroundColor: idx === 1 ? '#ffc21a' : '#c8231b',
                    color: idx === 1 ? '#1a1009' : '#ffffff',
                  }}
                >
                  {lbl}
                </span>
              ))}
            </div>

            <p className="max-w-md text-lg text-white/90">{labels.headline}</p>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#menu-preview"
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[var(--acc)] px-6 text-lg font-semibold text-[var(--onacc)] transition-transform active:scale-[0.96]"
              >
                {labels['Order now']}
              </a>
              <Button variant="ghost" size="lg" onClick={() => setBookingOpen(true)}>
                {labels['Book a table']}
              </Button>
            </div>
          </div>

          <SpinningDisc src={theme.discPhoto} alt={theme.discAlt} />
        </div>
      </section>

      <Marquee items={theme.marqueeItems} displayFontVar={theme.displayFontVar} />
      <DripDivider />

      <main className="mx-auto max-w-[1200px] space-y-8 px-4 pt-6">
        {/* Best-seller rail */}
        <section id="bestsellers" className="scroll-mt-24">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl md:text-3xl" style={{ fontFamily: theme.displayFontVar }}>
              {labels['Everyone orders these']}
            </h2>
            {menu.pricesNote ? (
              <span className="text-xs text-[var(--mut)]">
                {labels['Sample prices']} · {labels['Photo for reference']}
              </span>
            ) : null}
          </div>

          <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3">
            {bestSellers.map((item) => {
              const basePrice = item.variants[0]?.pricePaise ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.soldOut}
                  onClick={() => openItem(item)}
                  className="dish-card-interactive group relative w-[236px] flex-none snap-center overflow-hidden rounded-[18px] bg-[var(--card)] text-left text-white active:scale-[0.97] disabled:opacity-60"
                >
                  <Image
                    src={item.photo}
                    alt={item.name}
                    width={236}
                    height={300}
                    sizes="236px"
                    className="h-[300px] w-[236px] object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3.5 pb-3.5 pt-14">
                    <span className="block text-[22px] leading-tight" style={{ fontFamily: theme.displayFontVar }}>
                      {item.name}
                    </span>
                    <small className="mt-1 block text-sm font-semibold text-white/90">
                      {item.soldOut ? labels['Sold out'] : formatPaise(basePrice, lang)}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Search & filters */}
        <section id="menu-preview" className="sticky top-[56px] z-20 scroll-mt-20 space-y-2 bg-[var(--bg)] py-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={labels['Search the menu']}
            aria-label={labels['Search the menu']}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 text-base text-[var(--ink)]"
          />
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(
              [
                ['all', labels.All],
                ['best', labels.Bestsellers],
                ['special', labels["Today's special"]],
                ['under100', labels['Under ₹100']],
                ['fav', labels.Favourites],
              ] as Array<[FilterMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm font-semibold ${
                  filter === id
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'bg-[var(--soft2)] text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Menu by category */}
        {groupedCategories.length === 0 ? (
          <Card className="space-y-3 text-center">
            <p>{labels['Nothing matches']}</p>
            <Button
              variant="ghost"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              {labels['Clear filters']}
            </Button>
          </Card>
        ) : (
          groupedCategories.map((group) => (
            <section key={group.name} className="space-y-3">
              <h2 className="text-2xl" style={{ fontFamily: theme.displayFontVar }}>
                {group.name}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item, idx) => {
                  const minPrice = Math.min(...item.variants.map((v) => v.pricePaise));
                  const isFav = favs.includes(item.id);
                  return (
                    <Card
                      key={item.id}
                      data-reveal
                      style={{ transitionDelay: `${Math.min(idx * 45, 225)}ms` }}
                      className={`dish-card-interactive group relative grid grid-cols-[120px_1fr] gap-3 overflow-hidden p-0 md:grid-cols-1 ${
                        item.soldOut ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="relative h-full min-h-[140px] overflow-hidden bg-[var(--soft2)] md:h-[200px]">
                        <Image
                          src={item.photo}
                          alt={item.name}
                          width={400}
                          height={280}
                          sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 120px"
                          className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${item.soldOut ? 'grayscale' : ''}`}
                        />
                        {item.isBest ? (
                          <span className="absolute left-2 top-2 rounded-md bg-[var(--acc)] px-2 py-0.5 text-xs font-semibold text-[var(--onacc)]">
                            {labels.Bestseller}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          aria-pressed={isFav}
                          aria-label={labels.Favourites}
                          onClick={() => toggleFav(item.id)}
                          className="absolute right-1 top-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-black/35 text-lg text-white"
                        >
                          {isFav ? '♥' : '♡'}
                        </button>
                      </div>
                      <div className="flex flex-col justify-between gap-2 p-3">
                        <div>
                          <h3 className="text-lg font-semibold leading-snug">{item.name}</h3>
                          <p className="mt-0.5 text-sm text-[var(--mut)]">{item.description}</p>
                          <p className="mt-1 text-xs text-[var(--mut)]">{renderFoodLabels(item)}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-base font-bold">
                            {item.variants.length > 1 ? `${labels.from} ` : ''}
                            {formatPaise(minPrice, lang)}
                          </span>
                          <Button
                            variant="accent"
                            disabled={item.soldOut}
                            onClick={() => openItem(item)}
                          >
                            {item.soldOut ? labels['Sold out'] : labels.Add}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))
        )}

        {/* Visit & Footer */}
        <footer
          id="visit"
          className="scroll-mt-24 rounded-3xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-lg sm:p-8"
        >
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-stretch">
            <div className="flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--acc)]">
                  {labels['Come over']}
                </p>
                <h2
                  className="text-3xl tracking-wide sm:text-4xl"
                  style={{ fontFamily: theme.displayFontVar }}
                >
                  {theme.name}
                </h2>
                <p className="text-sm text-[var(--mut)]">{menu.tagline || labels.tagline}</p>

                <div className="grid gap-3 pt-2 text-sm sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--mut)]">
                      {labels['Location map'] ?? 'Location'}
                    </p>
                    <p className="mt-1 font-medium text-[var(--ink)]">{menu.address}</p>
                  </div>

                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--mut)]">
                      {labels.Hours ?? 'Hours'}
                    </p>
                    <p className="mt-1 font-medium text-[var(--ink)]">
                      {menu.hours || labels['Ask the cafe']}
                    </p>
                    <p className="mt-1 text-xs text-[var(--mut)]">
                      {labels['Dine in']} · {labels.Pickup}
                      {menu.deliveryOn ? ` · ${labels.Delivery}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <a
                    href={
                      typeof menu.mapLat === 'number' && typeof menu.mapLng === 'number'
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${menu.mapLat},${menu.mapLng}`
                          )}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${theme.name}, ${menu.address}`
                          )}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--acc)] px-5 text-sm font-bold text-[var(--onacc)] transition-transform active:scale-[0.97]"
                  >
                    <span>{labels['Get directions'] ?? 'Get directions'}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                  {menu.phone ? (
                    <a
                      href={`tel:${menu.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
                    >
                      {labels['Call cafe'] ?? labels.Call}: {menu.phone}
                    </a>
                  ) : null}
                  {menu.instagramUrl && menu.instagramUrl.startsWith('https://') ? (
                    <a
                      href={menu.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
                    >
                      <span>Instagram</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  ) : null}
                  <Button variant="ghost" onClick={() => setBookingOpen(true)}>
                    {labels['Book a table']}
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--line)] pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--mut)]">
                  {labels['Quick links'] ?? 'Quick links'}
                </p>
                <div className="flex flex-wrap gap-3 text-sm font-semibold">
                  <a href="#menu-preview" className="text-[var(--ink)] hover:text-[var(--acc)]">
                    {labels.Menu}
                  </a>
                  {demoMode ? (
                    <button
                      type="button"
                      onClick={() => setCartOpen(true)}
                      className="text-[var(--ink)] hover:text-[var(--acc)]"
                    >
                      {labels.Cart}
                    </button>
                  ) : (
                    <>
                      <Link href={`/${theme.slug}/cart`} className="text-[var(--ink)] hover:text-[var(--acc)]">
                        {labels.Cart}
                      </Link>
                      <Link href={`/${theme.slug}/orders`} className="text-[var(--ink)] hover:text-[var(--acc)]">
                        {labels.Orders}
                      </Link>
                    </>
                  )}
                  <a href="#bestsellers" className="text-[var(--ink)] hover:text-[var(--acc)]">
                    {labels.Bestsellers}
                  </a>
                </div>
              </div>
            </div>

            {/* Interactive Embedded Map (OpenStreetMap, zero API key) */}
            <div className="relative z-0 isolate min-h-[260px] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--soft2)]">
              <iframe
                title={`${theme.name} ${labels['Location map'] ?? 'Location map'}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full min-h-[260px] w-full border-0"
                style={{
                  visibility:
                    bookingOpen || cartOpen || selectedItem !== null
                      ? 'hidden'
                      : 'visible',
                }}
                src={
                  typeof menu.mapLat === 'number' && typeof menu.mapLng === 'number'
                    ? `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
                        `${(menu.mapLng - 0.005).toFixed(4)},${(menu.mapLat - 0.004).toFixed(4)},${(menu.mapLng + 0.005).toFixed(4)},${(menu.mapLat + 0.004).toFixed(4)}`
                      )}&layer=mapnik&marker=${encodeURIComponent(`${menu.mapLat},${menu.mapLng}`)}`
                    : theme.slug === 'mauli'
                      ? 'https://www.openstreetmap.org/export/embed.html?bbox=73.8888%2C18.6765%2C73.8988%2C18.6845&layer=mapnik&marker=18.6805%2C73.8938'
                      : 'https://www.openstreetmap.org/export/embed.html?bbox=73.8934%2C18.6731%2C73.9034%2C18.6811&layer=mapnik&marker=18.6771%2C73.8984'
                }
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4 text-xs text-[var(--mut)]">
            <span>© {new Date().getFullYear()} {theme.name} · Alandi Cafes</span>
            <span>{labels['Sample prices']} · {labels['Photo for reference']}</span>
          </div>
        </footer>
      </main>

      {/* Sticky view-order bar above BottomBar */}
      {totalQty > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[62px] z-30 mx-auto max-w-xl px-3 md:bottom-4">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto flex min-h-[54px] w-full items-center justify-between rounded-xl bg-[var(--acc)] px-4 text-base font-bold text-[var(--onacc)] shadow-xl"
          >
            <span>
              {(totalQty === 1 ? labels['{n} item, {p}'] : labels['{n} items, {p}'])
                .replace('{n}', String(totalQty))
                .replace('{p}', formatPaise(grandTotalPaise, lang))}
            </span>
            <span>{labels['View order']} →</span>
          </button>
        </div>
      ) : null}

      <BottomBar
        slug={theme.slug}
        basePath={demoMode ? `/demo/${theme.slug}` : undefined}
        onCartClick={demoMode ? () => setCartOpen(true) : undefined}
        labels={{
          menu: labels.Menu,
          cart: labels.Cart,
          orders: labels.Orders,
          visit: labels.Visit,
        }}
        cartCount={totalQty}
      />

      {/* Item customization Sheet */}
      <Sheet
        open={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.name ?? ''}
        closeLabel={labels.Close}
      >
        {selectedItem ? (
          <div className="space-y-4">
            <Image
              src={selectedItem.photo}
              alt={selectedItem.name}
              width={480}
              height={240}
              sizes="480px"
              className="h-[200px] w-full rounded-xl object-cover"
            />
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{labels['Choose one']}</legend>
              <div className="grid gap-2">
                {selectedItem.variants.map((variant, idx) => (
                  <label
                    key={variant.id}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[var(--soft2)] px-3 py-2"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="variant"
                        checked={idx === variantIdx}
                        onChange={() => setVariantIdx(idx)}
                      />
                      <span>{variant.name}</span>
                    </span>
                    <span className="font-semibold">
                      {formatPaise(variant.pricePaise, lang)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {selectedItem.addons.length > 0 ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">{labels['Add something']}</legend>
                <div className="grid gap-2">
                  {selectedItem.addons.map((addon) => {
                    const checked = selectedAddons.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[var(--soft2)] px-3 py-2"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddons((prev) =>
                                checked
                                  ? prev.filter((id) => id !== addon.id)
                                  : [...prev, addon.id]
                              )
                            }
                          />
                          <span>{addon.name}</span>
                        </span>
                        <span className="font-semibold">
                          +{formatPaise(addon.pricePaise, lang)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <Button
              variant="accent"
              size="lg"
              className="w-full"
              onClick={handleAddFromSheet}
            >
              {labels['Add to order, {p}'].replace('{p}', formatPaise(sheetTotal, lang))}
            </Button>
          </div>
        ) : null}
      </Sheet>

      {/* Cart & Checkout Sheet */}
      <Sheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={labels['Your order']}
        closeLabel={labels.Close}
      >
        {cart.length === 0 ? (
          <div className="space-y-4 py-4 text-center">
            <p>{labels['Your order is empty']}</p>
            <Button variant="accent" onClick={() => setCartOpen(false)}>
              {labels['See the menu']}
            </Button>
          </div>
        ) : (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
            {reconciled.lines.map((line) => (
              <div
                key={line.key}
                className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{line.displayName}</p>
                  {line.displayOptions ? (
                    <p className="text-xs text-[var(--mut)]">{line.displayOptions}</p>
                  ) : null}
                  {line.status === 'sold_out' || line.status === 'removed' ? (
                    <p className="text-xs font-semibold text-[#ff9a7c]">
                      {labels['Sold out']}
                    </p>
                  ) : (
                    <p className="text-sm font-semibold">
                      {formatPaise(line.currentUnitPaise * line.qty, lang)}
                    </p>
                  )}
                </div>

                {line.status === 'sold_out' || line.status === 'removed' ? (
                  <Button
                    variant="danger"
                    onClick={() =>
                      setCart((prev) => prev.filter((c) => c.key !== line.key))
                    }
                  >
                    {labels.Remove}
                  </Button>
                ) : (
                  <Stepper
                    value={line.qty}
                    min={0}
                    max={20}
                    decrementLabel={labels.Less}
                    incrementLabel={labels.More}
                    onChange={(next) =>
                      setCart((prev) =>
                        next === 0
                          ? prev.filter((c) => c.key !== line.key)
                          : prev.map((c) =>
                              c.key === line.key ? { ...c, qty: next } : c
                            )
                      )
                    }
                  />
                )}
              </div>
            ))}

            <div className="space-y-2">
              <p className="text-sm font-semibold">{labels.How}</p>
              <Segmented
                label={labels.How}
                value={mode}
                onChange={setMode}
                options={[
                  ...(hasSignedTable
                    ? [{ value: 'dine_in' as const, label: labels['Dine in'] }]
                    : []),
                  { value: 'pickup', label: labels.Pickup },
                  ...(menu.deliveryOn
                    ? [{ value: 'delivery' as const, label: labels.Delivery }]
                    : []),
                ]}
              />
              {!hasSignedTable ? (
                <p className="text-xs text-[var(--mut)]">
                  {labels['Scan the QR on your table']}
                </p>
              ) : null}
            </div>

            {mode === 'dine_in' && hasSignedTable ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold">
                  {labels['Table {n}'].replace('{n}', String(tableNo))}
                </p>
                {!tableConfirmed ? (
                  <label className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--soft2)] px-3 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={tableConfirmed}
                      onChange={(e) => setTableConfirmed(e.target.checked)}
                    />
                    <span>
                      {labels['Confirm table {n}'].replace('{n}', String(tableNo))}
                    </span>
                  </label>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={labels['Your name']}
                  aria-label={labels['Your name']}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
                />
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder={labels.Phone}
                  aria-label={labels.Phone}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
                />
                {mode === 'delivery' ? (
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={labels.Address}
                    aria-label={labels.Address}
                    rows={2}
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] p-3"
                  />
                ) : null}
              </div>
            )}

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={labels['Less spicy, no plastic']}
              aria-label={labels['Note for the kitchen']}
              maxLength={160}
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
            />

            <div className="space-y-2">
              <p className="text-sm font-semibold">{labels.Payment}</p>
              <Segmented
                label={labels.Payment}
                value={pay}
                onChange={setPay}
                options={[
                  { value: 'counter', label: labels['Pay at counter'] },
                  { value: 'upi', label: labels.UPI },
                ]}
              />
            </div>

            {deliveryFee > 0 ? (
              <div className="flex justify-between text-sm">
                <span>{labels['Delivery fee']}</span>
                <span>{formatPaise(deliveryFee, lang)}</span>
              </div>
            ) : null}

            <div className="flex justify-between text-lg font-bold">
              <span>{labels.Total}</span>
              <span>{formatPaise(grandTotalPaise, lang)}</span>
            </div>

            {orderError ? (
              <p role="alert" className="rounded-xl bg-[#4b2015] px-3 py-2 text-sm text-[#ff9a7c]">
                {orderError}
              </p>
            ) : null}

            <Button
              variant="accent"
              size="lg"
              className="w-full"
              disabled={placing || reconciled.hasBlockingIssues || !menu.takingOrders}
              onClick={handlePlaceOrder}
            >
              {menu.takingOrders
                ? labels['Place order']
                : labels['The cafe is not taking orders right now.']}
            </Button>
            {!demoMode ? (
              <Link
                href={`/${theme.slug}/cart`}
                onClick={() => setCartOpen(false)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
              >
                {labels['Open cart page']} →
              </Link>
            ) : null}
          </div>
        )}
      </Sheet>

      {/* Book a table Sheet */}
      <Sheet
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title={labels['Book a table']}
        closeLabel={labels.Close}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold">
              {labels.Date}
              <input
                type="date"
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
              />
            </label>
            <label className="text-sm font-semibold">
              {labels.Time}
              <input
                type="time"
                value={bookTime}
                onChange={(e) => setBookTime(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
              />
            </label>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{labels.Guests}</span>
            <Stepper
              value={bookGuests}
              min={1}
              max={20}
              decrementLabel={labels.Less}
              incrementLabel={labels.More}
              onChange={setBookGuests}
            />
          </div>
          <input
            type="text"
            value={bookName}
            onChange={(e) => setBookName(e.target.value)}
            placeholder={labels['Your name']}
            aria-label={labels['Your name']}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
          />
          <input
            type="tel"
            value={bookPhone}
            onChange={(e) => setBookPhone(e.target.value)}
            placeholder={labels.Phone}
            aria-label={labels.Phone}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3"
          />
          {bookMsg ? (
            <p role="status" className="rounded-xl bg-[var(--soft2)] px-3 py-2 text-sm font-semibold">
              {bookMsg}
            </p>
          ) : null}
          <Button variant="accent" size="lg" className="w-full" onClick={handleBookTable}>
            {labels.Book}
          </Button>
        </div>
      </Sheet>

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
}
