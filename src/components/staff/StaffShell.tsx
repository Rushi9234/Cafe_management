import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { signOutAction } from '@/app/staff/login/actions';
import { t, type Lang } from '@/lib/i18n';
import type { StaffContext, StaffRole } from '@/server/auth';
import { getTheme } from '@/themes';
import { bombayTheme } from '@/themes/bombay';

export interface StaffShellProps {
  staff: StaffContext;
  lang: Lang;
  active: 'orders' | 'stock' | 'menu' | 'bookings' | 'sales' | 'team' | 'settings';
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: StaffShellProps['active'];
  labelKey: string;
  minRole: StaffRole;
}> = [
  { id: 'orders', labelKey: 'Orders', minRole: 'kitchen' },
  { id: 'stock', labelKey: 'Stock', minRole: 'kitchen' },
  { id: 'menu', labelKey: 'Menu', minRole: 'manager' },
  { id: 'bookings', labelKey: 'Table bookings', minRole: 'manager' },
  { id: 'sales', labelKey: 'Sales', minRole: 'owner' },
  { id: 'team', labelKey: 'Team', minRole: 'owner' },
  { id: 'settings', labelKey: 'Settings', minRole: 'owner' },
];

const RANK: Record<StaffRole, number> = { kitchen: 1, manager: 2, owner: 3 };

export function StaffShell({ staff, lang, active, children }: StaffShellProps) {
  const visible = NAV_ITEMS.filter(
    (item) => RANK[staff.role] >= RANK[item.minRole]
  );
  const theme = getTheme(staff.cafeSlug) ?? bombayTheme;
  const cssVars: CSSProperties = {
    ['--bg' as string]: theme.colors.bg,
    ['--card' as string]: theme.colors.card,
    ['--ink' as string]: theme.colors.ink,
    ['--mut' as string]: theme.colors.mut,
    ['--line' as string]: theme.colors.line,
    ['--soft2' as string]: theme.colors.soft2,
    ['--main' as string]: theme.colors.main,
    ['--onmain' as string]: theme.colors.onMain,
    ['--acc' as string]: theme.colors.acc,
    ['--onacc' as string]: theme.colors.onAcc,
    ['--btn' as string]: theme.colors.btn,
    ['--onbtn' as string]: theme.colors.onBtn,
    ['--night' as string]: theme.colors.night,
    colorScheme: theme.colorScheme,
  };

  return (
    <div
      data-cafe={theme.slug}
      style={cssVars}
      className="min-h-screen bg-[var(--bg)] text-[var(--ink)]"
    >
      <header className="border-b border-[var(--line)] bg-[var(--card)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src={theme.discPhoto}
              alt={theme.discAlt}
              width={40}
              height={40}
              sizes="40px"
              className="h-10 w-10 shrink-0 rounded-full border border-[var(--line)] object-cover"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="truncate text-lg font-bold text-[var(--main)]"
                  style={{ fontFamily: theme.displayFontVar }}
                >
                  {staff.cafeName}
                </span>
                <span className="rounded-lg bg-[var(--soft2)] px-2.5 py-0.5 text-xs font-semibold uppercase text-[var(--mut)]">
                  {t(
                    lang,
                    staff.role === 'kitchen'
                      ? 'Kitchen'
                      : staff.role === 'manager'
                        ? 'Manager'
                        : 'Owner'
                  )}
                </span>
              </div>
              <p className="truncate text-xs text-[var(--mut)]">
                {t(lang, theme.taglineKey)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/${staff.cafeSlug}`}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3.5 text-sm font-semibold text-[var(--ink)]"
            >
              {t(lang, 'Guest view')}
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
              >
                {t(lang, 'Sign out')}
              </button>
            </form>
          </div>
        </div>

        <nav
          aria-label={t(lang, 'Menu')}
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2"
        >
          {visible.map((item) => {
            const isCurrent = item.id === active;
            return (
              <Link
                key={item.id}
                href={`/staff/${staff.cafeSlug}/${item.id}`}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-3.5 text-sm font-semibold ${
                  isCurrent
                    ? 'bg-[var(--acc)] text-[var(--onacc)]'
                    : 'text-[var(--mut)] hover:bg-[var(--soft2)]'
                }`}
              >
                {t(lang, item.labelKey)}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
