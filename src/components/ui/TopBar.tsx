'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useScrollProgress } from '@/components/motion/useScrollProgress';
import { LANG_COOKIE, type Lang } from '@/lib/i18n';
import type { CafeTheme } from '@/themes/types';

export interface TopBarProps {
  theme: CafeTheme;
  lang: Lang;
  labels: {
    language: string;
    menu: string;
    cart: string;
    orders: string;
    visit: string;
    allCafes: string;
  };
  cartCount?: number;
  activeTab?: 'menu' | 'cart' | 'orders' | 'visit';
  basePath?: string;
  homeHref?: string;
  onCartClick?: () => void;
}

export function TopBar({
  theme,
  lang,
  labels,
  cartCount = 0,
  activeTab = 'menu',
  basePath,
  homeHref = '/',
  onCartClick,
}: TopBarProps) {
  const router = useRouter();
  const { progress, shrunk } = useScrollProgress();
  const cafeRoot = basePath ?? `/${theme.slug}`;

  const onLanguageChange = (next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]">
      <div
        className={`mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-3 sm:px-4 transition-[padding] duration-250 ${
          shrunk ? 'py-1.5' : 'py-2.5 sm:py-3'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <Link
            href={homeHref}
            aria-label={labels.allCafes}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[var(--soft2)] px-2 text-sm font-semibold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
          >
            ←
          </Link>
          <Link
            href={cafeRoot}
            className="truncate text-[20px] leading-none tracking-wide sm:text-[26px]"
            style={{ fontFamily: theme.displayFontVar }}
          >
            {theme.slug === 'bombay' ? (
              <span className="bg-gradient-to-b from-[#ffe25a] via-[#ff8a1c] to-[#f04a12] bg-clip-text text-transparent">
                BOMBAY
              </span>
            ) : (
              <span className="text-[var(--acc)]">
                Mauli <span className="text-[var(--ink)]">Dessert</span>
              </span>
            )}
          </Link>
          <span className="hidden shrink-0 rounded-md border border-[var(--line)] bg-[var(--soft2)] px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--mut)] sm:inline-flex">
            Preview
          </span>
        </div>

        <nav aria-label={labels.menu} className="hidden items-center gap-1 md:flex">
          <Link
            href={`${cafeRoot}#menu-preview`}
            aria-current={activeTab === 'menu' ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
              activeTab === 'menu'
                ? 'bg-[var(--main)] text-[var(--onmain)]'
                : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
            }`}
          >
            {labels.menu}
          </Link>
          {onCartClick ? (
            <button
              type="button"
              onClick={onCartClick}
              data-cart-target
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${
                activeTab === 'cart'
                  ? 'bg-[var(--main)] text-[var(--onmain)]'
                  : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
              }`}
            >
              <span>{labels.cart}</span>
              {cartCount > 0 ? (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--acc)] px-1.5 text-xs font-bold text-[var(--onacc)]">
                  {cartCount}
                </span>
              ) : null}
            </button>
          ) : (
            <Link
              href={`${cafeRoot}/cart`}
              data-cart-target
              aria-current={activeTab === 'cart' ? 'page' : undefined}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${
                activeTab === 'cart'
                  ? 'bg-[var(--main)] text-[var(--onmain)]'
                  : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
              }`}
            >
              <span>{labels.cart}</span>
              {cartCount > 0 ? (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--acc)] px-1.5 text-xs font-bold text-[var(--onacc)]">
                  {cartCount}
                </span>
              ) : null}
            </Link>
          )}
          <Link
            href={basePath ? `${cafeRoot}#menu-preview` : `${cafeRoot}/orders`}
            aria-current={activeTab === 'orders' ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
              activeTab === 'orders'
                ? 'bg-[var(--main)] text-[var(--onmain)]'
                : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
            }`}
          >
            {labels.orders}
          </Link>
          <Link
            href={`${cafeRoot}#visit`}
            aria-current={activeTab === 'visit' ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
              activeTab === 'visit'
                ? 'bg-[var(--main)] text-[var(--onmain)]'
                : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
            }`}
          >
            {labels.visit}
          </Link>
        </nav>

        <div className="relative inline-flex shrink-0 items-center">
          <select
            aria-label={labels.language}
            value={lang}
            onChange={(e) => onLanguageChange(e.target.value as Lang)}
            className="h-[44px] w-auto min-w-[68px] cursor-pointer appearance-none rounded-xl border border-[var(--line)] bg-[var(--soft2)] py-0 pl-2.5 pr-6 text-sm font-semibold leading-normal text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--acc)] sm:text-base"
            style={{ WebkitAppearance: 'none', MozAppearance: 'none' }}
          >
            <option value="en">EN</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
          </select>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[var(--mut)]"
          >
            ▾
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="absolute bottom-[-2px] left-0 h-[3px] w-full origin-left bg-[var(--acc)]"
        style={{ transform: `scaleX(${progress})` }}
      />
    </header>
  );
}
