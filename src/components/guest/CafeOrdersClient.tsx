'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BottomBar } from '@/components/ui/BottomBar';
import { Card } from '@/components/ui/Card';
import { TopBar } from '@/components/ui/TopBar';
import {
  loadGuestCart,
  loadGuestOrders,
  type SavedGuestOrderRecord,
} from '@/lib/guest-storage';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { CafeTheme } from '@/themes/types';

export interface CafeOrdersClientProps {
  theme: CafeTheme;
  lang: Lang;
  labels: Record<string, string>;
}

export function CafeOrdersClient({
  theme,
  lang,
  labels,
}: CafeOrdersClientProps) {
  const [orders, setOrders] = useState<SavedGuestOrderRecord[]>([]);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    queueMicrotask(() => {
      setOrders(loadGuestOrders(theme.slug));
      setCartCount(
        loadGuestCart(theme.slug).reduce((sum, line) => sum + line.qty, 0)
      );
    });
  }, [theme.slug]);

  const modeLabel = useMemo(
    () => (mode: SavedGuestOrderRecord['mode']) => {
      if (mode === 'dine_in') return labels['Dine in'];
      if (mode === 'delivery') return labels.Delivery;
      return labels.Pickup;
    },
    [labels]
  );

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

  return (
    <div
      data-cafe={theme.slug}
      style={cssVars}
      className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] md:pb-12"
    >
      <TopBar
        theme={theme}
        lang={lang}
        activeTab="orders"
        cartCount={cartCount}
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
              {labels['Your recent orders']}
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

        {orders.length === 0 ? (
          <Card className="space-y-4 py-10 text-center">
            <p className="text-lg font-semibold">{labels['No orders yet']}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/${theme.slug}#menu-preview`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--acc)] px-5 text-sm font-semibold text-[var(--onacc)]"
              >
                {labels['See the menu']}
              </Link>
              <Link
                href={`/${theme.slug}/cart`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-5 text-sm font-semibold text-[var(--ink)]"
              >
                {labels.Cart}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {orders.map((order) => (
              <Card
                key={order.trackKey}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-lg font-bold">
                    {labels.Token} #{order.token}
                  </p>
                  <p className="text-xs text-[var(--mut)]">
                    {modeLabel(order.mode)}
                    {order.mode === 'dine_in' && order.tableNo
                      ? ` · ${labels['Table {n}'].replace('{n}', String(order.tableNo))}`
                      : ''}
                  </p>
                  <p className="text-sm font-semibold text-[var(--main)]">
                    {formatPaise(order.totalPaise, lang)}
                  </p>
                </div>
                <Link
                  href={`/${theme.slug}/order/${order.trackKey}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[var(--acc)] px-4 text-sm font-semibold text-[var(--onacc)]"
                >
                  {labels['Track order']} →
                </Link>
              </Card>
            ))}
          </div>
        )}
      </main>

      <BottomBar
        slug={theme.slug}
        activeTab="orders"
        cartCount={cartCount}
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
