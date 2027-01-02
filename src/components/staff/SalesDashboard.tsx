'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  CategoryDonutSvg,
  RevenueComparisonSvg,
  SparklineSvg,
} from '@/components/demo/DemoCharts';
import { Card } from '@/components/ui/Card';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { SalesReport } from '@/server/reports';

export interface SalesDashboardProps {
  cafeSlug: string;
  lang: Lang;
  range: 'today' | '7d' | '30d' | 'custom';
  report: SalesReport;
  labels: Record<string, string>;
  basePath?: string;
  isSample?: boolean;
  onRangeChange?: (range: 'today' | '7d' | '30d' | 'custom', from?: string, to?: string) => void;
  onDownloadCsv?: () => void;
  onDownloadExcel?: () => void;
}

function pctDelta(cur: number, prev: number): string | null {
  if (prev <= 0) return null;
  const pct = Math.round(((cur - prev) / prev) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

export function SalesDashboard({
  cafeSlug,
  lang,
  range,
  report,
  labels,
  basePath,
  isSample = false,
  onRangeChange,
  onDownloadCsv,
  onDownloadExcel,
}: SalesDashboardProps) {
  const [fromInput, setFromInput] = useState(report.fromDate);
  const [toInput, setToInput] = useState(report.toDate);
  const [dayAsTable, setDayAsTable] = useState(false);
  const [hourAsTable, setHourAsTable] = useState(false);
  const [itemAsTable, setItemAsTable] = useState(false);
  const [catAsTable, setCatAsTable] = useState(false);

  const salesHref = basePath ?? `/staff/${cafeSlug}/sales`;
  const useWeekly = report.byDay.length > 31;
  const timeSeries = useMemo(
    () =>
      useWeekly
        ? report.byWeek.map((w) => ({ label: w.weekStart, orders: w.orders, totalPaise: w.totalPaise }))
        : report.byDay.map((d) => ({ label: d.day, orders: d.orders, totalPaise: d.totalPaise })),
    [useWeekly, report.byWeek, report.byDay]
  );

  const prevDelta = pctDelta(report.summary.totalPaise, report.previousSummary.totalPaise);

  const sparkRev = useMemo(
    () => timeSeries.map((d) => d.totalPaise),
    [timeSeries]
  );
  const sparkOrders = useMemo(
    () => timeSeries.map((d) => d.orders),
    [timeSeries]
  );
  const comparisonPoints = useMemo(() => {
    const prevAvg =
      timeSeries.length > 0 && report.previousSummary.totalPaise > 0
        ? Math.round(report.previousSummary.totalPaise / timeSeries.length)
        : 0;
    return timeSeries.map((d) => ({
      label: d.label.slice(5),
      currentPaise: d.totalPaise,
      previousPaise: prevAvg,
    }));
  }, [timeSeries, report.previousSummary.totalPaise]);

  const categoryDonutItems = useMemo(() => {
    const totalCatRev = Math.max(
      1,
      report.byCategory.reduce((s, c) => s + c.totalPaise, 0)
    );
    return report.byCategory.map((c) => ({
      rawCategory: c.category,
      category: c.category,
      qty: c.qty,
      revenuePaise: c.totalPaise,
      pct: Math.round((c.totalPaise / totalCatRev) * 100),
    }));
  }, [report.byCategory]);

  const highDemandItems = useMemo(() => report.byItem.slice(0, 5), [report.byItem]);
  const lowDemandItems = useMemo(
    () => [...report.byItem].sort((a, b) => a.qty - b.qty || a.totalPaise - b.totalPaise).slice(0, 5),
    [report.byItem]
  );
  const maxItemQty = Math.max(1, highDemandItems[0]?.qty ?? 1);
  const modeTotalOrders = Math.max(
    1,
    report.byMode.reduce((s, m) => s + m.orders, 0)
  );
  const payTotalOrders = Math.max(
    1,
    report.byPay.reduce((s, p) => s + p.orders, 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{labels.Sales}</h1>
            {isSample && (
              <span className="rounded-full bg-amber-900/70 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                {labels['Sample data']}
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--mut)]">
            {report.fromDate} → {report.toDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['today', labels['Sales today']],
              ['7d', labels['Last 7 days']],
              ['30d', labels['Last 30 days']],
            ] as const
          ).map(([id, text]) =>
            onRangeChange ? (
              <button
                key={id}
                type="button"
                onClick={() => onRangeChange(id)}
                className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
                  range === id
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'bg-[var(--soft2)] text-[var(--ink)]'
                }`}
              >
                {text}
              </button>
            ) : (
              <Link
                key={id}
                href={`${salesHref}?range=${id}`}
                className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
                  range === id
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'bg-[var(--soft2)] text-[var(--ink)]'
                }`}
              >
                {text}
              </Link>
            )
          )}

          {onDownloadCsv ? (
            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ff5a1f] px-4 text-sm font-bold text-[#1a0a03]"
            >
              CSV
            </button>
          ) : (
            <a
              href={`/api/v1/staff/${cafeSlug}/sales.csv?from=${report.fromDate}&to=${report.toDate}`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ff5a1f] px-4 text-sm font-bold text-[#1a0a03]"
            >
              CSV
            </a>
          )}

          {onDownloadExcel ? (
            <button
              type="button"
              onClick={onDownloadExcel}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#2eb872] px-4 text-sm font-bold text-[#0c1a12]"
            >
              {labels.Excel}
            </button>
          ) : (
            <a
              href={`/api/v1/staff/${cafeSlug}/sales.xlsx?from=${report.fromDate}&to=${report.toDate}`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#2eb872] px-4 text-sm font-bold text-[#0c1a12]"
            >
              {labels.Excel}
            </a>
          )}
        </div>
      </div>

      <form
        method="get"
        action={salesHref}
        onSubmit={(e) => {
          if (onRangeChange) {
            e.preventDefault();
            onRangeChange('custom', fromInput, toInput);
          }
        }}
        className="flex flex-wrap items-end gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-xs"
      >
        <input type="hidden" name="range" value="custom" />
        <label className="space-y-1">
          <span className="block text-[var(--mut)]">{labels.From}</span>
          <input
            type="date"
            name="from"
            value={fromInput}
            onChange={(e) => setFromInput(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[var(--mut)]">{labels.To}</span>
          <input
            type="date"
            name="to"
            value={toInput}
            onChange={(e) => setToInput(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
          />
        </label>
        <button
          type="submit"
          className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-4 text-sm font-semibold text-[var(--ink)]"
        >
          {labels.Apply}
        </button>
      </form>

      {report.summary.orders === 0 && report.cancellations.length === 0 ? (
        <Card className="border-[var(--line)] bg-[var(--card)] py-8 text-center text-[var(--mut)]">
          {labels['No orders yet']}
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
              <div className="min-w-0">
                <p className="text-xs text-[var(--mut)]">{labels['Total ordered']}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--main)]">
                  {formatPaise(report.summary.totalPaise, lang)}
                </p>
                <p className="mt-1 text-xs text-[var(--mut)]">
                  {labels['Previous period']}:{' '}
                  {prevDelta ?? labels['No earlier data']}
                </p>
              </div>
              <SparklineSvg
                values={sparkRev}
                color="var(--main)"
                label={labels['Total ordered']}
              />
            </Card>
            <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
              <div className="min-w-0">
                <p className="text-xs text-[var(--mut)]">{labels['Total paid']}</p>
                <p className="mt-1 text-2xl font-bold text-[#2eb872]">
                  {formatPaise(report.paidSummary.paidPaise, lang)}
                </p>
                <p className="mt-1 text-xs text-[var(--mut)]">
                  {report.paidSummary.paidOrders} {labels.orders}
                </p>
              </div>
              <SparklineSvg
                values={sparkRev}
                color="#2eb872"
                label={labels['Total paid']}
              />
            </Card>
            <Card className="flex items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]">
              <div className="min-w-0">
                <p className="text-xs text-[var(--mut)]">{labels.orders}</p>
                <p className="mt-1 text-2xl font-bold">{report.summary.orders}</p>
                <p className="mt-1 text-xs text-[var(--mut)]">
                  {labels['average order']}: {formatPaise(report.summary.avgOrderPaise, lang)}
                </p>
              </div>
              <SparklineSvg
                values={sparkOrders}
                color="var(--acc)"
                label={labels.orders}
              />
            </Card>
            <Card className="border-[var(--line)] bg-[var(--card)]">
              <p className="text-xs text-[var(--mut)]">{labels['Avg cook time']}</p>
              <p className="mt-1 text-2xl font-bold">
                {report.summary.avgCookMinutes} {labels.min}
              </p>
            </Card>
            <Card className="border-[var(--line)] bg-[var(--card)]">
              <p className="text-xs text-[var(--mut)]">{labels['Repeat guests']}</p>
              <p className="mt-1 text-2xl font-bold">{report.repeatGuests}</p>
            </Card>
            <Card className="border-[var(--line)] bg-[var(--card)]">
              <p className="text-xs text-[var(--mut)]">
                {labels['Today vs same weekday last week']}
              </p>
              <p className="mt-1 text-sm">
                {labels.Today}:{' '}
                <strong>{formatPaise(report.todaySummary.totalPaise, lang)}</strong> (
                {report.todaySummary.orders})
              </p>
              <p className="text-sm text-[var(--mut)]">
                {labels['Last week']}:{' '}
                {report.lastWeekSameDaySummary.orders === 0
                  ? labels['No earlier data']
                  : `${formatPaise(report.lastWeekSameDaySummary.totalPaise, lang)} (${report.lastWeekSameDaySummary.orders})`}
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  {useWeekly ? labels['Sales by week'] : labels['Sales by day']}
                </h2>
                <button
                  type="button"
                  onClick={() => setDayAsTable((v) => !v)}
                  className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--soft2)] px-3 text-xs font-semibold"
                >
                  {dayAsTable ? labels['Show as chart'] : labels['Show as table']}
                </button>
              </div>
              {dayAsTable ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--line)] text-[var(--mut)]">
                        <th className="py-1.5">{useWeekly ? labels['Sales by week'] : labels['Sales by day']}</th>
                        <th className="py-1.5">{labels.orders}</th>
                        <th className="py-1.5 text-right">{labels.Total}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timeSeries.map((d) => (
                        <tr key={d.label} className="border-b border-[var(--line)]/40">
                          <td className="py-1.5">{d.label}</td>
                          <td className="py-1.5">{d.orders}</td>
                          <td className="py-1.5 text-right font-semibold">
                            {formatPaise(d.totalPaise, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <SvgBarChart
                  title={useWeekly ? labels['Sales by week'] : labels['Sales by day']}
                  color="#ff5a1f"
                  rows={timeSeries.map((d) => ({
                    label: d.label.slice(5),
                    value: d.totalPaise,
                    display: formatPaise(d.totalPaise, lang),
                  }))}
                />
              )}
            </Card>

            <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{labels['Best sellers today']}</h2>
                <button
                  type="button"
                  onClick={() => setItemAsTable((v) => !v)}
                  className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--soft2)] px-3 text-xs font-semibold"
                >
                  {itemAsTable ? labels['Show as chart'] : labels['Show as table']}
                </button>
              </div>
              {itemAsTable ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--line)] text-[var(--mut)]">
                        <th className="py-1.5">{labels['Best sellers today']}</th>
                        <th className="py-1.5">{labels.orders}</th>
                        <th className="py-1.5 text-right">{labels.Total}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.byItem.map((i) => (
                        <tr key={i.itemId} className="border-b border-[var(--line)]/40">
                          <td className="py-1.5">{i.name}</td>
                          <td className="py-1.5">{i.qty}</td>
                          <td className="py-1.5 text-right font-semibold">
                            {formatPaise(i.totalPaise, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <SvgHorizontalBars
                  title={labels['Best sellers today']}
                  color="#ffc21a"
                  rows={report.byItem.slice(0, 8).map((i) => ({
                    label: i.name,
                    value: i.qty,
                    display: `${i.qty} · ${formatPaise(i.totalPaise, lang)}`,
                  }))}
                />
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">{labels['By hour (IST)']}</h2>
                <button
                  type="button"
                  onClick={() => setHourAsTable((v) => !v)}
                  className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--soft2)] px-3 text-xs font-semibold"
                >
                  {hourAsTable ? labels['Show as chart'] : labels['Show as table']}
                </button>
              </div>
              {hourAsTable ? (
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  {report.byHour.map((h) => (
                    <div key={h.hour} className="rounded-lg bg-[var(--soft2)] p-2">
                      <div className="font-bold">{String(h.hour).padStart(2, '0')}:00</div>
                      <div>
                        {h.orders} {labels.orders}
                      </div>
                      <div>{formatPaise(h.totalPaise, lang)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <SvgBarChart
                  title={labels['By hour (IST)']}
                  color="#2eb872"
                  rows={report.byHour.map((h) => ({
                    label: `${String(h.hour).padStart(2, '0')}h`,
                    value: h.orders,
                    display: `${h.orders} (${formatPaise(h.totalPaise, lang)})`,
                  }))}
                />
              )}
            </Card>

            <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">{labels['By category']}</h2>
                <button
                  type="button"
                  onClick={() => setCatAsTable((v) => !v)}
                  className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[var(--soft2)] px-3 text-xs font-semibold"
                >
                  {catAsTable ? labels['Show as chart'] : labels['Show as table']}
                </button>
              </div>
              {catAsTable ? (
                <div className="space-y-1.5 text-sm">
                  {report.byCategory.map((c) => (
                    <div key={c.category} className="flex justify-between">
                      <span>{c.category}</span>
                      <span>
                        {c.qty} · {formatPaise(c.totalPaise, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <CategoryDonutSvg
                  items={categoryDonutItems}
                  lang={lang}
                  title={labels['By category']}
                />
              )}
            </Card>
          </div>

          {comparisonPoints.length > 1 && (
            <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {labels['Period comparison'] ?? labels['Previous period']}
                </h2>
                <span className="text-xs text-[var(--mut)]">
                  {report.fromDate} → {report.toDate}
                </span>
              </div>
              <RevenueComparisonSvg
                points={comparisonPoints}
                lang={lang}
                title={labels['Period comparison'] ?? labels['Sales by day']}
                currentLabel={labels['Total ordered']}
                previousLabel={labels['Previous period']}
              />
            </Card>
          )}

          {report.byItem.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--main)]">
                    {labels['High demand'] ?? labels['Best sellers today']}
                  </h2>
                  <span className="text-xs text-[var(--mut)]">
                    {labels['Top sellers'] ?? labels['Best sellers today']}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {highDemandItems.map((it) => (
                    <div key={it.itemId} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-semibold">{it.name}</span>
                        <span className="shrink-0 text-[var(--mut)]">
                          {it.qty} {labels.Sold ?? labels.orders} · {formatPaise(it.totalPaise, lang)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--main)]"
                          style={{ width: `${Math.max(8, Math.round((it.qty / maxItemQty) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--acc)]">
                    {labels['Low demand'] ?? labels['Best sellers today']}
                  </h2>
                  <span className="text-xs text-[var(--mut)]">
                    {labels['Slow movers'] ?? labels.orders}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {lowDemandItems.map((it) => (
                    <div key={it.itemId} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-semibold">{it.name}</span>
                        <span className="shrink-0 text-[var(--mut)]">
                          {it.qty} {labels.Sold ?? labels.orders} · {formatPaise(it.totalPaise, lang)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--acc)]"
                          style={{ width: `${Math.max(6, Math.round((it.qty / maxItemQty) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="space-y-2 border-[var(--line)] bg-[var(--card)]">
              <h2 className="text-base font-bold">{labels['By order type']}</h2>
              {report.byMode.map((m) => (
                <div key={m.mode} className="space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">{m.mode}</span>
                    <span className="text-[var(--mut)]">
                      {m.orders} · {formatPaise(m.totalPaise, lang)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--main)]"
                      style={{ width: `${Math.max(5, Math.round((m.orders / modeTotalOrders) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </Card>

            <Card className="space-y-2 border-[var(--line)] bg-[var(--card)]">
              <h2 className="text-base font-bold">{labels['By payment type']}</h2>
              {report.byPay.map((p) => (
                <div key={p.pay} className="space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">{p.pay}</span>
                    <span className="text-[var(--mut)]">
                      {p.orders} · {formatPaise(p.totalPaise, lang)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full bg-[#2eb872]"
                      style={{ width: `${Math.max(5, Math.round((p.orders / payTotalOrders) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </Card>

            <Card className="space-y-2 border-[var(--line)] bg-[var(--card)]">
              <h2 className="text-base font-bold">{labels['Cancelled orders']}</h2>
              {report.cancellations.length === 0 ? (
                <p className="text-sm text-[var(--mut)]">0</p>
              ) : (
                <div className="space-y-1.5 text-sm">
                  {report.cancellations.map((c, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap justify-between gap-2 border-t border-[var(--line)] pt-1.5"
                    >
                      <span>
                        {c.reason} · <em>{c.staffName}</em>
                        {c.paidCancelled > 0
                          ? ` (${c.paidCancelled} ${labels.paid})`
                          : ''}
                      </span>
                      <span className="font-semibold">
                        {c.orders} · {formatPaise(c.totalPaise, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function SvgBarChart({
  title,
  color,
  rows,
}: {
  title: string;
  color: string;
  rows: Array<{ label: string; value: number; display: string }>;
}) {
  if (rows.length === 0) return null;
  const maxVal = Math.max(1, ...rows.map((r) => r.value));
  const w = 360;
  const h = 140;
  const barGap = 4;
  const barW = Math.max(6, Math.floor((w - 20) / rows.length) - barGap);

  return (
    <svg
      role="img"
      aria-label={title}
      viewBox={`0 0 ${w} ${h}`}
      className="h-40 w-full"
    >
      <title>{title}</title>
      {rows.map((r, idx) => {
        const barH = Math.max(2, Math.round((r.value / maxVal) * 95));
        const x = 10 + idx * (barW + barGap);
        const y = 110 - barH;
        return (
          <g key={`${r.label}-${idx}`}>
            <rect x={x} y={y} width={barW} height={barH} rx={3} fill={color}>
              <title>{`${r.label}: ${r.display}`}</title>
            </rect>
            {rows.length <= 16 && (
              <text
                x={x + barW / 2}
                y={128}
                textAnchor="middle"
                fontSize="8"
                fill="var(--mut)"
              >
                {r.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function SvgHorizontalBars({
  title,
  color,
  rows,
}: {
  title: string;
  color: string;
  rows: Array<{ label: string; value: number; display: string }>;
}) {
  if (rows.length === 0) return null;
  const maxVal = Math.max(1, ...rows.map((r) => r.value));
  const rowH = 26;
  const h = rows.length * rowH + 8;

  return (
    <svg
      role="img"
      aria-label={title}
      viewBox={`0 0 360 ${h}`}
      className="w-full"
    >
      <title>{title}</title>
      {rows.map((r, idx) => {
        const y = idx * rowH + 6;
        const barW = Math.max(4, Math.round((r.value / maxVal) * 140));
        return (
          <g key={`${r.label}-${idx}`}>
            <text x={0} y={y + 13} fontSize="10" fill="var(--ink)">
              {r.label.slice(0, 16)}
            </text>
            <rect x={112} y={y + 4} width={barW} height={11} rx={3} fill={color}>
              <title>{`${r.label}: ${r.display}`}</title>
            </rect>
            <text x={356} y={y + 13} textAnchor="end" fontSize="10" fill="var(--mut)">
              {r.display}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
