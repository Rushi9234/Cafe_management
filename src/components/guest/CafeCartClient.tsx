'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { placeOrderAction } from '@/app/[cafe]/actions';
import { BottomBar } from '@/components/ui/BottomBar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { TopBar } from '@/components/ui/TopBar';
import { makeCartLineKey, reconcileCart, type CartLine } from '@/lib/cart';
import {
  loadGuestCart,
  loadGuestTableContext,
  safeRandomUuid,
  saveGuestCart,
  saveGuestOrderRecord,
  saveGuestTableContext,
} from '@/lib/guest-storage';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { CafeMenuData } from '@/server/menu';
import type { CafeTheme } from '@/themes/types';

export interface CafeCartClientProps {
  theme: CafeTheme;
  menu: CafeMenuData;
  lang: Lang;
  initialTable: number | null;
  initialTableSig: string | null;
  labels: Record<string, string>;
}

export function CafeCartClient({
  theme,
  menu,
  lang,
  initialTable,
  initialTableSig,
  labels,
}: CafeCartClientProps) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [tableNo, setTableNo] = useState<number | null>(initialTable);
  const [tableSig, setTableSig] = useState<string | null>(initialTableSig);
  const [tableConfirmed, setTableConfirmed] = useState(false);

  const [mode, setMode] = useState<'dine_in' | 'pickup' | 'delivery'>(
    initialTable && initialTableSig ? 'dine_in' : 'pickup'
  );
  const [pay, setPay] = useState<'counter' | 'upi'>('counter');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [idemKey, setIdemKey] = useState(() => safeRandomUuid());

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setCart(loadGuestCart(theme.slug));
      if (initialTable && initialTableSig) {
        saveGuestTableContext(theme.slug, {
          tableNo: initialTable,
          sig: initialTableSig,
        });
      } else {
        const storedTable = loadGuestTableContext(theme.slug);
        if (storedTable && storedTable.tableNo <= menu.tableCount) {
          setTableNo(storedTable.tableNo);
          setTableSig(storedTable.sig);
          setMode('dine_in');
        }
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [theme.slug, initialTable, initialTableSig, menu.tableCount]);

  useEffect(() => {
    if (!hydrated) return;
    saveGuestCart(theme.slug, cart);
  }, [cart, hydrated, theme.slug]);

  const hasSignedTable = tableNo !== null && Boolean(tableSig);
  const reconciled = useMemo(
    () => reconcileCart(cart, menu.items),
    [cart, menu.items]
  );
  const totalQty = useMemo(
    () => cart.reduce((sum, l) => sum + l.qty, 0),
    [cart]
  );
  const deliveryFee =
    mode === 'delivery' && menu.deliveryOn ? menu.deliveryFeePaise : 0;
  const grandTotalPaise = reconciled.subtotalPaise + deliveryFee;

  const upsellItems = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.itemId));
    return menu.items
      .filter((it) => !it.soldOut && !inCartIds.has(it.id) && it.variants.length > 0)
      .sort((a, b) => Number(b.isBest || b.isSpecial) - Number(a.isBest || a.isSpecial))
      .slice(0, 3);
  }, [menu.items, cart]);

  const handleQuickAddUpsell = (itemId: string) => {
    const item = menu.items.find((i) => i.id === itemId);
    const variant = item?.variants[0];
    if (!item || !variant) return;
    const key = makeCartLineKey(item.id, variant.id, []);
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, qty: Math.min(20, l.qty + 1) } : l
        );
      }
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          variantId: variant.id,
          addonIds: [],
          qty: 1,
          displayName: item.name,
          displayOptions: variant.name,
          displayUnitPaise: variant.pricePaise,
          photo: item.photo,
        },
      ];
    });
  };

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

  const handlePlaceOrder = async () => {
    setOrderError(null);
    if (mode === 'dine_in' && !tableConfirmed) {
      setOrderError(
        (labels['Confirm table {n}'] ?? 'Confirm table {n}').replace(
          '{n}',
          String(tableNo)
        )
      );
      return;
    }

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

    setPlacing(true);
    const res = await placeOrderAction({
      cafeSlug: theme.slug,
      idemKey,
      mode,
      pay,
      table: mode === 'dine_in' ? tableNo : null,
      tableSig: mode === 'dine_in' ? tableSig ?? '' : '',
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
          formatPaise(
            Math.max(0, menu.minDeliveryPaise - reconciled.subtotalPaise),
            lang
          )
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
    router.push(`/${theme.slug}/order/${res.trackKey}`);
  };

  return (
    <div
      data-cafe={theme.slug}
      style={cssVars}
      className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] md:pb-12"
    >
      <TopBar
        theme={theme}
        lang={lang}
        activeTab="cart"
        cartCount={totalQty}
        labels={{
          language: labels.Language,
          menu: labels.Menu,
          cart: labels.Cart,
          orders: labels.Orders,
          visit: labels.Visit,
          allCafes: labels.All,
        }}
      />

      <main className="mx-auto max-w-[960px] space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              className="text-3xl tracking-wide sm:text-4xl"
              style={{ fontFamily: theme.displayFontVar }}
            >
              {labels['Your order']}
            </h1>
            <p className="text-sm text-[var(--mut)]">
              {theme.name} · {labels.tagline}
            </p>
          </div>
          <Link
            href={`/${theme.slug}#menu-preview`}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)] hover:opacity-90"
          >
            ← {labels['Back to menu']}
          </Link>
        </div>

        {!menu.takingOrders ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 py-3 text-center text-sm font-medium">
            {labels['Not taking orders now. You can still see the menu.']}
          </div>
        ) : null}

        {cart.length === 0 ? (
          <Card className="space-y-4 py-10 text-center">
            <p className="text-lg font-semibold">{labels['Your order is empty']}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/${theme.slug}#menu-preview`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--acc)] px-5 text-sm font-semibold text-[var(--onacc)]"
              >
                {labels['See the menu']}
              </Link>
              <Link
                href={`/${theme.slug}/orders`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-5 text-sm font-semibold text-[var(--ink)]"
              >
                {labels['Your recent orders']}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <div className="space-y-6">
              <Card className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                  <h2 className="text-lg font-bold">{labels.Items}</h2>
                  <Button
                    variant="ghost"
                    onClick={() => setCart([])}
                  >
                    {labels['Clear cart']}
                  </Button>
                </div>

                <div className="space-y-3">
                  {reconciled.lines.map((line) => (
                    <div
                      key={line.key}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 last:border-b-0 last:pb-0"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Image
                          src={line.photo}
                          alt={line.displayName}
                          width={64}
                          height={64}
                          sizes="64px"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover bg-[var(--soft2)]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{line.displayName}</p>
                          {line.displayOptions ? (
                            <p className="truncate text-xs text-[var(--mut)]">
                              {line.displayOptions}
                            </p>
                          ) : null}
                          {line.status === 'sold_out' || line.status === 'removed' ? (
                            <p className="text-xs font-semibold text-[#ff9a7c]">
                              {labels['Sold out']}
                            </p>
                          ) : (
                            <p className="text-sm font-semibold text-[var(--main)]">
                              {formatPaise(line.currentUnitPaise * line.qty, lang)}
                            </p>
                          )}
                        </div>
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
                </div>
              </Card>

              {upsellItems.length > 0 ? (
                <Card className="space-y-3">
                  <h2 className="text-base font-bold">
                    {labels['Add with your order'] ?? 'Add with your order'}
                  </h2>
                  <div className="grid gap-3">
                    {upsellItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--soft2)] p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Image
                            src={item.photo}
                            alt={item.name}
                            width={48}
                            height={48}
                            sizes="48px"
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{item.name}</p>
                            <p className="text-xs font-semibold text-[var(--main)]">
                              {formatPaise(item.variants[0].pricePaise, lang)}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="accent"
                          className="shrink-0 whitespace-nowrap"
                          onClick={() => handleQuickAddUpsell(item.id)}
                        >
                          + {labels.Add ?? 'Add'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              ) : null}
            </div>

            <Card className="space-y-4 lg:sticky lg:top-20">
              <h2 className="text-lg font-bold">{labels['Order summary']}</h2>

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
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3 text-base"
                  />
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder={labels.Phone}
                    aria-label={labels.Phone}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3 text-base"
                  />
                  {mode === 'delivery' ? (
                    <textarea
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={labels.Address}
                      aria-label={labels.Address}
                      rows={2}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] p-3 text-base"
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
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3 text-base"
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

              <div className="flex justify-between border-t border-[var(--line)] pt-3 text-lg font-bold">
                <span>{labels.Total}</span>
                <span>{formatPaise(grandTotalPaise, lang)}</span>
              </div>

              {orderError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-[#4b2015] px-3 py-2 text-sm text-[#ff9a7c]"
                >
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
            </Card>
          </div>
        )}
      </main>

      <BottomBar
        slug={theme.slug}
        activeTab="cart"
        cartCount={totalQty}
        labels={{
          menu: labels.Menu,
          cart: labels.Cart,
          orders: labels.Orders,
          visit: labels.Visit,
        }}
      />
    </div>
  );
}
