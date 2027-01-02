'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DemoAiAssistantCard } from '@/components/demo/DemoAiAssistantCard';
import {
  CategoryDonutSvg,
  HourlyPeakBarSvg,
  RevenueComparisonSvg,
  SparklineSvg,
  WeeklyModeBarSvg,
} from '@/components/demo/DemoCharts';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { todayIstDate } from '@/lib/dates';
import {
  computeDemoOverviewAnalytics,
  type DashboardRange,
  type DemoDashboardFilters,
} from '@/lib/demo-analytics';
import {
  getDemoBookingStatusLabel,
  getDemoModeLabel,
  getDemoOrderStatusLabel,
  localizeDemoText,
} from '@/lib/demo-i18n';
import type { DemoOrder, DemoOrderStatus, DemoState } from '@/lib/demo-store';
import { DEMO_THEME_CAFE_META, type DemoThemeMode } from '@/lib/demo-theme';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';

interface DemoDashboardTabProps {
  state: DemoState;
  lang: Lang;
  theme?: DemoThemeMode;
  onOpenSalesTab: () => void;
  onOpenOrdersTab: () => void;
  onOpenMenuTab: () => void;
  onOpenBookingsTab: () => void;
  onMoveOrder: (
    order: DemoOrder,
    nextStatus: DemoOrderStatus,
    reason?: string
  ) => void;
}

export function DemoDashboardTab({
  state,
  lang,
  theme = 'dark',
  onOpenSalesTab,
  onOpenOrdersTab,
  onOpenMenuTab,
  onOpenBookingsTab,
  onMoveOrder,
}: DemoDashboardTabProps) {
  const today = todayIstDate();
  const [range, setRange] = useState<DashboardRange>('all');
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);
  const [modeFilter, setModeFilter] = useState<DemoDashboardFilters['mode']>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filters = useMemo<DemoDashboardFilters>(
    () => ({
      range,
      fromDate: range === 'custom' ? fromDate : undefined,
      toDate: range === 'custom' ? toDate : undefined,
      mode: modeFilter,
      category: categoryFilter,
    }),
    [range, fromDate, toDate, modeFilter, categoryFilter]
  );

  const analytics = useMemo(
    () => computeDemoOverviewAnalytics(state, lang, filters),
    [state, lang, filters]
  );

  const hasActiveFilter =
    range !== 'all' || modeFilter !== 'all' || categoryFilter !== 'all';

  const resetFilters = () => {
    setRange('all');
    setModeFilter('all');
    setCategoryFilter('all');
  };

  const cafeMeta = DEMO_THEME_CAFE_META[theme];

  const [revRange, setRevRange] = useState<'week' | 'month' | 'year'>('month');
  const [recentQuery, setRecentQuery] = useState('');

  const maxHighQty = Math.max(1, analytics.highDemand[0]?.qty ?? 1);

  const todayFormatted = useMemo(() => {
    const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'Asia/Kolkata',
    }).format(new Date());
  }, [lang]);

  const recentOrders = useMemo(() => {
    const q = recentQuery.trim().toLowerCase();
    return state.orders
      .filter((o) => {
        if (!q) return true;
        const itemsText = o.items
          .map((i) => `${i.itemName} ${localizeDemoText(i.itemName, lang)}`)
          .join(' ')
          .toLowerCase();
        const tableStr = o.tableNo ? `table ${o.tableNo}` : '';
        return (
          String(o.token).includes(q) ||
          o.guestName.toLowerCase().includes(q) ||
          itemsText.includes(q) ||
          tableStr.includes(q)
        );
      })
      .slice(0, 6);
  }, [state.orders, recentQuery, lang]);

  const activeSeasonObj = analytics.seasons.find((s) => s.isActive);

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--mut)]">
            {t(lang, 'Demo Cafe')} / {t(lang, 'Dashboard')}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold sm:text-3xl">
              {t(lang, 'Cafe overview')}
            </h1>
            <span className="rounded-full border border-[var(--line)] bg-[var(--soft2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
              {t(lang, 'Sample data')}
            </span>
          </div>
          <p className="text-xs text-[var(--mut)]">
            {t(lang, 'Data summary')}: {analytics.filteredOrdersCount} /{' '}
            {analytics.totalOrdersAllTime} {t(lang, 'orders')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={onOpenMenuTab}>
            + {t(lang, 'Add item')}
          </Button>
          <Button variant="accent" onClick={onOpenOrdersTab} className="gap-2">
            {analytics.activeOrdersCount > 0 && (
              <span
                aria-hidden="true"
                className="live-pulse inline-block h-2.5 w-2.5 rounded-full bg-current"
              />
            )}
            <span>
              {t(lang, 'Live orders')} ({analytics.activeOrdersCount})
            </span>
          </Button>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', t(lang, 'All')],
                ['today', t(lang, 'Today')],
                ['7d', t(lang, 'Last 7 days')],
                ['30d', t(lang, 'Last 30 days')],
                ['custom', t(lang, 'Custom range')],
              ] as Array<[DashboardRange, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={range === id}
                onClick={() => setRange(id)}
                className={`min-h-[44px] rounded-xl px-3.5 text-xs font-semibold ${
                  range === id
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--soft2)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t(lang, 'Category')}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base font-semibold text-[var(--ink)]"
            >
              <option value="all">{t(lang, 'All categories')}</option>
              {analytics.availableCategories.map((cat) => (
                <option key={cat.rawName} value={cat.rawName}>
                  {cat.label}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <Button variant="ghost" onClick={resetFilters}>
                {t(lang, 'Reset filters')}
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', t(lang, 'All modes')],
                ['dine_in', t(lang, 'Dine in')],
                ['pickup', t(lang, 'Pickup')],
                ['delivery', t(lang, 'Delivery')],
              ] as Array<[DemoDashboardFilters['mode'], string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={modeFilter === id}
                onClick={() => setModeFilter(id)}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                  modeFilter === id
                    ? 'bg-[var(--acc)] text-[var(--onacc)]'
                    : 'border border-[var(--line)] bg-[var(--bg)] text-[var(--mut)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5">
                <span className="text-[var(--mut)]">{t(lang, 'From')}</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 text-base text-[var(--ink)]"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[var(--mut)]">{t(lang, 'To')}</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 text-base text-[var(--ink)]"
                />
              </label>
            </div>
          )}
        </div>
      </Card>

      {/* Row 1: Connected Cafe Identity Hero + 2 Primary KPIs with Sparklines */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col justify-between gap-4 border-[var(--line)] bg-[var(--card)] lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <img
                src={cafeMeta.heroPhoto}
                alt={cafeMeta.discAlt}
                className="h-16 w-16 shrink-0 rounded-2xl border border-[var(--line)] object-cover shadow-md"
              />
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--acc)]">
                  {todayFormatted} · {t(lang, cafeMeta.badgeKey)}
                </p>
                <h2 className="truncate text-xl font-bold sm:text-2xl">
                  {cafeMeta.cafeName} · {t(lang, 'Dashboard')}
                </h2>
                <p className="text-sm text-[var(--mut)]">
                  {t(lang, 'Active orders')}: <strong className="text-[var(--ink)]">{analytics.activeOrdersCount}</strong> ·{' '}
                  {t(lang, 'Bookings')}: <strong className="text-[var(--ink)]">{analytics.pendingBookingsCount}</strong> ·{' '}
                  {t(lang, 'Active season')}: <strong className="text-[var(--ink)]">{activeSeasonObj?.label}</strong>
                </p>
              </div>
            </div>
            <Link
              href={`/${cafeMeta.cafeSlug}`}
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3.5 text-xs font-bold text-[var(--ink)]"
            >
              {cafeMeta.cafeName} · {t(lang, 'Guest view')} →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="accent" onClick={onOpenOrdersTab}>
              {t(lang, 'Orders')} →
            </Button>
            <Button variant="ghost" onClick={onOpenBookingsTab}>
              {t(lang, 'Bookings')} ({analytics.pendingBookingsCount})
            </Button>
            <Button variant="ghost" onClick={onOpenSalesTab}>
              {t(lang, 'Sales')} →
            </Button>
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Card className="flex items-center justify-between gap-3 border-[var(--line)] bg-[var(--card)]">
            <div className="min-w-0">
              <p className="text-xs text-[var(--mut)]">{t(lang, 'Revenue')}</p>
              <p className="mt-1 text-2xl font-bold text-[var(--main)]">
                {formatPaise(analytics.totalRevenuePaise, lang)}
              </p>
              <p className="mt-1 text-xs text-[var(--mut)]">
                {analytics.revenueDeltaPct !== null ? (
                  <span
                    className={
                      analytics.revenueDeltaPct >= 0
                        ? 'font-semibold text-[#2eb872]'
                        : 'font-semibold text-[var(--red)]'
                    }
                  >
                    {analytics.revenueDeltaPct >= 0 ? '↗' : '↘'}{' '}
                    {Math.abs(analytics.revenueDeltaPct)}%
                  </span>
                ) : (
                  '-'
                )}{' '}
                {t(lang, 'vs last week')}
              </p>
            </div>
            <SparklineSvg
              values={analytics.sparkRevenue14d}
              color="var(--main)"
              label={t(lang, 'Revenue')}
            />
          </Card>

          <Card className="flex items-center justify-between gap-3 border-[var(--line)] bg-[var(--card)]">
            <div className="min-w-0">
              <p className="text-xs text-[var(--mut)]">{t(lang, 'Orders')}</p>
              <p className="mt-1 text-2xl font-bold">
                {analytics.filteredOrdersCount}
              </p>
              <p className="mt-1 text-xs text-[var(--mut)]">
                {analytics.ordersDeltaPct !== null ? (
                  <span
                    className={
                      analytics.ordersDeltaPct >= 0
                        ? 'font-semibold text-[#2eb872]'
                        : 'font-semibold text-[var(--red)]'
                    }
                  >
                    {analytics.ordersDeltaPct >= 0 ? '↗' : '↘'}{' '}
                    {Math.abs(analytics.ordersDeltaPct)}%
                  </span>
                ) : (
                  '-'
                )}{' '}
                {t(lang, 'vs last week')}
              </p>
            </div>
            <SparklineSvg
              values={analytics.sparkOrders14d}
              color="var(--acc)"
              label={t(lang, 'Orders')}
            />
          </Card>
        </div>
      </div>

      {/* Row 2: Secondary 4 Sparkline KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
          <div className="min-w-0">
            <p className="text-xs text-[var(--mut)]">{t(lang, 'Items served')}</p>
            <p className="mt-1 text-2xl font-bold">{analytics.itemsServedTotal}</p>
            <p className="mt-1 text-xs text-[var(--mut)]">
              {t(lang, 'average order')}:{' '}
              {formatPaise(analytics.avgOrderPaise, lang)}
            </p>
          </div>
          <SparklineSvg
            values={analytics.sparkItems14d}
            color="#2eb872"
            label={t(lang, 'Items served')}
          />
        </Card>

        <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
          <div className="min-w-0">
            <p className="text-xs text-[var(--mut)]">{t(lang, 'Total paid')}</p>
            <p className="mt-1 text-2xl font-bold text-[#2eb872]">
              {formatPaise(analytics.paidRevenuePaise, lang)}
            </p>
            <p className="mt-1 text-xs text-[var(--mut)]">
              {t(lang, 'Pending payment')}:{' '}
              {formatPaise(analytics.unpaidRevenuePaise, lang)}
            </p>
          </div>
          <SparklineSvg
            values={analytics.sparkRevenue14d}
            color="#2eb872"
            label={t(lang, 'Total paid')}
          />
        </Card>

        <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
          <div className="min-w-0">
            <p className="text-xs text-[var(--mut)]">{t(lang, 'Repeat guests')}</p>
            <p className="mt-1 text-2xl font-bold">{analytics.repeatGuestsCount}</p>
            <p className="mt-1 text-xs text-[var(--mut)]">
              {t(lang, 'Today')}: {analytics.todayOrdersCount} {t(lang, 'orders')}
            </p>
          </div>
          <SparklineSvg
            values={analytics.sparkCookMinutes}
            color="var(--acc)"
            label={t(lang, 'Repeat guests')}
          />
        </Card>

        <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
          <div className="min-w-0">
            <p className="text-xs text-[var(--mut)]">{t(lang, 'Table bookings')}</p>
            <p className="mt-1 text-2xl font-bold">{state.bookings.length}</p>
            <p className="mt-1 text-xs text-[var(--mut)]">
              {t(lang, 'Cancelled orders')}: {analytics.cancelledCount}
            </p>
          </div>
          <SparklineSvg
            values={analytics.sparkOrders14d}
            color="var(--main)"
            label={t(lang, 'Table bookings')}
          />
        </Card>
      </div>

      {/* Row 3: Revenue Overview Chart + Sales by Category Donut */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 border-[var(--line)] bg-[var(--card)] lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">{t(lang, 'Revenue overview')}</h2>
              <p className="text-xs text-[var(--mut)]">
                {t(lang, 'Total ordered')}:{' '}
                {formatPaise(analytics.totalRevenuePaise, lang)}
              </p>
            </div>
            <div className="flex rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1">
              {(
                [
                  ['week', t(lang, 'Week')],
                  ['month', t(lang, 'Month')],
                  ['year', t(lang, 'Year')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRevRange(id)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                    revRange === id
                      ? 'bg-[var(--main)] text-[var(--onmain)]'
                      : 'text-[var(--mut)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <RevenueComparisonSvg
            points={analytics.revenueSeries[revRange]}
            lang={lang}
            title={t(lang, 'Revenue overview')}
            currentLabel={t(lang, 'Current')}
            previousLabel={t(lang, 'Previous')}
          />
        </Card>

        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">{t(lang, 'By category')}</h2>
              <p className="text-[11px] text-[var(--mut)]">
                {t(lang, 'Click a category to filter')}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSalesTab}
              className="min-h-[36px] text-xs font-semibold text-[var(--acc)] hover:underline"
            >
              {t(lang, 'Sales')} →
            </button>
          </div>
          <CategoryDonutSvg
            items={analytics.categoryShareAll}
            lang={lang}
            title={t(lang, 'By category')}
            selectedCategory={categoryFilter}
            onSelectCategory={setCategoryFilter}
            emptyLabel={t(lang, 'No orders yet')}
          />
        </Card>
      </div>

      {/* Row 3b: Peak Hours + Order Breakdown + Payment Breakdown */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)] lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'Peak hours')}</h2>
            <span className="text-xs text-[var(--mut)]">
              {t(lang, 'By hour (IST)')}
            </span>
          </div>
          <HourlyPeakBarSvg
            hours={analytics.hourlyDemand}
            lang={lang}
            title={t(lang, 'By hour (IST)')}
          />
        </Card>

        <Card className="space-y-4 border-[var(--line)] bg-[var(--card)]">
          <div className="space-y-2">
            <h2 className="text-base font-bold">{t(lang, 'Order breakdown')}</h2>
            {analytics.modeBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--mut)]">{t(lang, 'No orders yet')}</p>
            ) : (
              <div className="space-y-2 text-xs">
                {analytics.modeBreakdown.map((m) => (
                  <div key={m.key} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{m.label}</span>
                      <span className="text-[var(--mut)]">
                        {m.orders} · {formatPaise(m.revenuePaise, lang)} ({m.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                      <div
                        className="h-full rounded-full bg-[var(--main)]"
                        style={{ width: `${Math.max(4, m.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--line)] pt-3">
            <h3 className="text-sm font-bold">{t(lang, 'Payment breakdown')}</h3>
            {analytics.payBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--mut)]">{t(lang, 'No orders yet')}</p>
            ) : (
              <div className="space-y-2 text-xs">
                {analytics.payBreakdown.map((p) => (
                  <div key={p.key} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{p.label}</span>
                      <span className="text-[var(--mut)]">
                        {p.orders} · {formatPaise(p.revenuePaise, lang)} ({p.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                      <div
                        className="h-full rounded-full bg-[#2eb872]"
                        style={{ width: `${Math.max(4, p.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Row 4: Orders This Week Stacked + High Demand (Best Sellers) + Up Next Bookings */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <h2 className="text-lg font-bold">{t(lang, 'Orders this week')}</h2>
          <WeeklyModeBarSvg
            days={analytics.weeklyModeSeries}
            title={t(lang, 'Orders this week')}
            dineInLabel={t(lang, 'Dine in')}
            takeawayLabel={t(lang, 'Takeaway')}
          />
        </Card>

        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--main)]">
              {t(lang, 'High demand')}
            </h2>
            <button
              type="button"
              onClick={onOpenMenuTab}
              className="min-h-[36px] text-xs font-semibold text-[var(--acc)] hover:underline"
            >
              {t(lang, 'View all')}
            </button>
          </div>
          <div className="space-y-2.5">
            {analytics.highDemand.map((item) => {
              const widthPct = Math.max(
                8,
                Math.round((item.qty / maxHighQty) * 100)
              );
              return (
                <div key={item.itemId} className="space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {item.photo && (
                        <img
                          src={item.photo}
                          alt={item.name}
                          className="h-8 w-8 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="truncate text-[11px] text-[var(--mut)]">
                          {item.categoryName} · {formatPaise(item.pricePaise, lang)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[var(--ink)]">
                      {item.qty} {t(lang, 'Sold')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--main)]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{t(lang, 'Up next')}</h2>
            <button
              type="button"
              onClick={onOpenBookingsTab}
              className="min-h-[36px] text-xs font-semibold text-[var(--acc)] hover:underline"
            >
              {t(lang, 'View all')}
            </button>
          </div>
          {state.bookings.length === 0 ? (
            <p className="text-sm text-[var(--mut)]">
              {t(lang, 'No bookings yet')}
            </p>
          ) : (
            <div className="space-y-2">
              {state.bookings.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">{b.guestName}</strong>
                    <span className="rounded bg-[var(--soft2)] px-2 py-0.5 font-semibold text-[var(--main)]">
                      {getDemoBookingStatusLabel(lang, b.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--mut)]">
                    {b.bookingTime} · {b.partySize} {t(lang, 'Guests')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Row 5: Low Demand + Seasonal Demand + Orders by Table */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--acc)]">
              {t(lang, 'Low demand')}
            </h2>
            <span className="text-xs text-[var(--mut)]">
              {t(lang, 'Slow movers')}
            </span>
          </div>
          <div className="space-y-2.5">
            {analytics.lowDemand.map((item) => {
              const widthPct = Math.max(
                6,
                Math.round((item.qty / maxHighQty) * 100)
              );
              return (
                <div key={item.itemId} className="space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{item.name}</span>
                    <span className="shrink-0 text-xs text-[var(--mut)]">
                      {item.qty} {t(lang, 'Sold')} ({item.sharePct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--acc)]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)] lg:col-span-2">
          <h2 className="text-lg font-bold">{t(lang, 'Seasonal demand')}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {analytics.seasons.map((season) => (
              <div
                key={season.id}
                className={`space-y-2 rounded-xl border p-3 ${
                  season.isActive
                    ? 'border-[var(--main)] bg-[var(--soft2)]/60'
                    : 'border-[var(--line)] bg-[var(--bg)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{season.label}</p>
                    <p className="text-xs text-[var(--mut)]">
                      {season.monthsLabel}
                    </p>
                  </div>
                  {season.isActive && (
                    <span className="rounded-lg bg-[var(--main)] px-2 py-0.5 text-[11px] font-bold text-[var(--onmain)]">
                      {t(lang, 'Active season')}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold">
                  {season.orders} {t(lang, 'orders')} ·{' '}
                  {formatPaise(season.revenuePaise, lang)}
                </p>
                <ul className="space-y-1 text-xs text-[var(--mut)]">
                  {season.topItems.map((ti) => (
                    <li key={ti.itemId} className="flex justify-between gap-2">
                      <span className="truncate">{ti.name}</span>
                      <span className="shrink-0 font-semibold text-[var(--ink)]">
                        {ti.qty}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Row 6: Recent Orders Searchable Table (Responsive, zero overflow clip) */}
      <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t(lang, 'Recent orders')}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={recentQuery}
              onChange={(e) => setRecentQuery(e.target.value)}
              placeholder={t(lang, 'Search orders')}
              aria-label={t(lang, 'Search orders')}
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base text-[var(--ink)] sm:w-56"
            />
            <Button variant="ghost" onClick={onOpenOrdersTab}>
              {t(lang, 'View all')}
            </Button>
          </div>
        </div>

        {recentOrders.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--mut)]">
            {t(lang, 'No orders here.')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] text-xs text-[var(--mut)]">
                  <th className="py-2 pr-3">{t(lang, 'Orders')}</th>
                  <th className="py-2 pr-3">{t(lang, 'Items')}</th>
                  <th className="hidden py-2 pr-3 md:table-cell">{t(lang, 'How')}</th>
                  <th className="py-2 pr-3">{t(lang, 'Total')}</th>
                  <th className="py-2 pr-3">{t(lang, 'Status')}</th>
                  <th className="py-2 text-right">{t(lang, 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} className="border-b border-[var(--line)]/50">
                    <td className="py-2.5 pr-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold">#{o.token}</span>
                        {o.mode === 'dine_in' && o.tableNo && (
                          <span className="rounded bg-[var(--main)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--onmain)]">
                            {t(lang, 'Table {n}', { n: o.tableNo })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--mut)]">{o.guestName}</p>
                    </td>
                    <td className="max-w-[200px] py-2.5 pr-3 align-top text-xs">
                      {o.items
                        .map(
                          (li) =>
                            `${li.qty}× ${localizeDemoText(li.itemName, lang)}`
                        )
                        .join(', ')}
                    </td>
                    <td className="hidden py-2.5 pr-3 align-top text-xs text-[var(--mut)] md:table-cell">
                      {getDemoModeLabel(lang, o.mode)}
                    </td>
                    <td className="py-2.5 pr-3 align-top font-semibold">
                      {formatPaise(o.totalPaise, lang)}
                    </td>
                    <td className="py-2.5 pr-3 align-top">
                      <span className="rounded-lg bg-[var(--soft2)] px-2 py-0.5 text-xs font-bold text-[var(--main)]">
                        {getDemoOrderStatusLabel(lang, o.status)}
                      </span>
                    </td>
                    <td className="py-2.5 text-right align-top">
                      <div className="flex justify-end gap-1.5">
                        {o.status === 'new' && (
                          <button
                            type="button"
                            onClick={() => onMoveOrder(o, 'cooking')}
                            className="min-h-[36px] rounded-lg bg-[var(--acc)] px-2.5 text-xs font-bold text-[var(--onacc)]"
                          >
                            {t(lang, 'Start cooking')}
                          </button>
                        )}
                        {o.status === 'cooking' && (
                          <button
                            type="button"
                            onClick={() => onMoveOrder(o, 'ready')}
                            className="min-h-[36px] rounded-lg bg-[var(--main)] px-2.5 text-xs font-bold text-[var(--onmain)]"
                          >
                            {t(lang, 'Mark ready')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onOpenOrdersTab}
                          className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 text-xs font-semibold"
                        >
                          {t(lang, 'Open menu')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Row 7: Orders by Table + How to Improve */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <h2 className="text-lg font-bold">{t(lang, 'Orders by table')}</h2>
          {analytics.byTable.length === 0 ? (
            <p className="text-sm text-[var(--mut)]">{t(lang, 'No orders yet')}</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {analytics.byTable.map((tb) => (
                <div
                  key={tb.tableNo}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-[var(--main)]">
                      {t(lang, 'Table {n}', { n: tb.tableNo })}
                    </strong>
                    {tb.activeOrders > 0 && (
                      <span className="rounded bg-[#2eb872]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#2eb872]">
                        {tb.activeOrders}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[var(--mut)]">
                    {tb.orders} {t(lang, 'orders')}
                  </p>
                  <p className="font-semibold">
                    {formatPaise(tb.revenuePaise, lang)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <h2 className="text-lg font-bold">{t(lang, 'How to improve')}</h2>
          <div className="space-y-2">
            {analytics.improvements.map((imp) => (
              <div
                key={imp.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[var(--main)]">{imp.title}</p>
                  <span className="rounded-lg bg-[var(--soft2)] px-2 py-0.5 text-xs font-semibold text-[var(--ink)]">
                    {imp.metric}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--mut)]">{imp.detail}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Row 8: Built-in AI Assistant grounded in collected store */}
      <DemoAiAssistantCard state={state} lang={lang} />
    </div>
  );
}
