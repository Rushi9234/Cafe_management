'use client';

import Link from 'next/link';
import type { CafeSlug } from '@/themes/types';

export interface BottomBarProps {
  slug: CafeSlug;
  labels: {
    menu: string;
    cart: string;
    orders: string;
    visit: string;
  };
  cartCount?: number;
  activeTab?: 'menu' | 'cart' | 'orders' | 'visit';
  basePath?: string;
  onCartClick?: () => void;
}

export function BottomBar({
  slug,
  labels,
  cartCount = 0,
  activeTab = 'menu',
  basePath,
  onCartClick,
}: BottomBarProps) {
  const cafeRoot = basePath ?? `/${slug}`;
  const items = [
    { id: 'menu', label: labels.menu, href: `${cafeRoot}#menu-preview` },
    { id: 'cart', label: labels.cart, href: `${cafeRoot}/cart`, isCart: true },
    { id: 'orders', label: labels.orders, href: basePath ? `${cafeRoot}#menu-preview` : `${cafeRoot}/orders` },
    { id: 'visit', label: labels.visit, href: `${cafeRoot}#visit` },
  ] as const;

  return (
    <nav
      aria-label={labels.menu}
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur-sm md:hidden"
    >
      {items.map((item) => {
        const active = item.id === activeTab;
        if ('isCart' in item && onCartClick) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={onCartClick}
              data-cart-target
              className={`relative flex min-h-[56px] items-center justify-center gap-1 border-t-2 px-1.5 text-center text-xs font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-[var(--acc)] ${
                active
                  ? 'border-[var(--acc)] text-[var(--acc)]'
                  : 'border-transparent text-[var(--ink)]'
              }`}
            >
              <span className="truncate">{item.label}</span>
              {cartCount > 0 ? (
                <span className="inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--acc)] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[var(--onacc)]">
                  {cartCount}
                </span>
              ) : null}
            </button>
          );
        }
        return (
          <Link
            key={item.id}
            href={item.href}
            data-cart-target={'isCart' in item ? true : undefined}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-h-[56px] items-center justify-center gap-1 border-t-2 px-1.5 text-center text-xs font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-[var(--acc)] ${
              active
                ? 'border-[var(--acc)] text-[var(--acc)]'
                : 'border-transparent text-[var(--ink)]'
            }`}
          >
            <span className="truncate">{item.label}</span>
            {'isCart' in item && cartCount > 0 ? (
              <span className="inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--acc)] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[var(--onacc)]">
                {cartCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
