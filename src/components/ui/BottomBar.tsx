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
}

export function BottomBar({
  slug,
  labels,
  cartCount = 0,
  activeTab = 'menu',
}: BottomBarProps) {
  const items = [
    { id: 'menu', label: labels.menu, href: `/${slug}` },
    { id: 'cart', label: labels.cart, href: `/${slug}#bestsellers`, isCart: true },
    { id: 'orders', label: labels.orders, href: `/${slug}#menu-preview` },
    { id: 'visit', label: labels.visit, href: `/${slug}#visit` },
  ] as const;

  return (
    <nav
      aria-label={labels.menu}
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--line)] bg-[var(--bg)] md:hidden"
    >
      {items.map((item) => {
        const active = item.id === activeTab;
        return (
          <Link
            key={item.id}
            href={item.href}
            data-cart-target={'isCart' in item ? true : undefined}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-h-[56px] items-center justify-center px-1 text-center text-xs font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-[var(--acc)] ${
              active ? 'text-[var(--acc)]' : 'text-[var(--ink)]'
            }`}
          >
            <span className="truncate">{item.label}</span>
            {'isCart' in item && cartCount > 0 ? (
              <span className="ml-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--acc)] px-1 text-[11px] font-bold text-[var(--onacc)]">
                {cartCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
