import Link from 'next/link';
import type { ReactNode } from 'react';
import { signOutAction } from '@/app/staff/login/actions';
import { t, type Lang } from '@/lib/i18n';
import type { StaffContext, StaffRole } from '@/server/auth';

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

  return (
    <div className="min-h-screen bg-[#14100e] text-[#fff7ee]">
      <header className="border-b border-[#43362e] bg-[#211a16]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold text-[#ffc21a]">
              {staff.cafeName}
            </span>
            <span className="rounded-lg bg-[#33281f] px-2.5 py-1 text-xs font-semibold uppercase text-[#cdbcae]">
              {t(lang, staff.role === 'kitchen' ? 'Kitchen' : staff.role === 'manager' ? 'Manager' : 'Owner')}
            </span>
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#33281f] px-4 text-sm font-semibold text-[#fff7ee]"
            >
              {t(lang, 'Sign out')}
            </button>
          </form>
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
                    ? 'bg-[#ff5a1f] text-[#1a0a03]'
                    : 'text-[#cdbcae] hover:bg-[#33281f]'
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
