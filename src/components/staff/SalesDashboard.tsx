'use client';

import Link from 'next/link';
import type { Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import type { SalesReport } from '@/server/reports';
import { Card } from '@/components/ui/Card';

export interface SalesDashboardProps {
  cafeSlug: string;
  lang: Lang;
  range: 'today' | '7d' | '30d';
  report: SalesReport;
  labels: Record<string, string>;
}

export function SalesDashboard({
  cafeSlug,
  lang,
  range,
  report,
  labels,
}: SalesDashboardProps) {
  const maxDay = Math.max(1, ...report.byDay.map((d) => d.totalPaise));
  const maxItem = Math.max(1, ...report.byItem.map((i) => i.qty));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{labels.Sales}</h1>
          <p className="text-xs text-[#cdbcae]">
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
          ).map(([id, text]) => (
            <Link
              key={id}
              href={`/staff/${cafeSlug}/sales?range=${id}`}
              className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
                range === id
                  ? 'bg-[#ffc21a] text-[#1a1009]'
                  : 'bg-[#33281f] text-[#fff7ee]'
              }`}
            >
              {text}
            </Link>
          ))}
          <a
            href={`/api/v1/staff/${cafeSlug}/sales.csv?from=${report.fromDate}&to=${report.toDate}`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ff5a1f] px-4 text-sm font-bold text-[#1a0a03]"
          >
            CSV
          </a>
        </div>
      </div>

      {report.summary.orders === 0 && report.cancellations.length === 0 ? (
        <Card className="bg-[#211a16] border-[#43362e] py-8 text-center text-[#cdbcae]">
          {labels['No orders yet']}
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="bg-[#211a16] border-[#43362e]">
              <p className="text-xs text-[#cdbcae]">{labels.Total}</p>
              <p className="mt-1 text-2xl font-bold">
                {formatPaise(report.summary.totalPaise, lang)}
              </p>
            </Card>
            <Card className="bg-[#211a16] border-[#43362e]">
              <p className="text-xs text-[#cdbcae]">{labels.orders}</p>
              <p className="mt-1 text-2xl font-bold">{report.summary.orders}</p>
            </Card>
            <Card className="bg-[#211a16] border-[#43362e]">
              <p className="text-xs text-[#cdbcae]">{labels['average order']}</p>
              <p className="mt-1 text-2xl font-bold">
                {formatPaise(report.summary.avgOrderPaise, lang)}
              </p>
            </Card>
            <Card className="bg-[#211a16] border-[#43362e]">
              <p className="text-xs text-[#cdbcae]">Avg cook time</p>
              <p className="mt-1 text-2xl font-bold">
                {report.summary.avgCookMinutes} min
              </p>
            </Card>
            <Card className="bg-[#211a16] border-[#43362e]">
              <p className="text-xs text-[#cdbcae]">Repeat guests</p>
              <p className="mt-1 text-2xl font-bold">{report.repeatGuests}</p>
            </Card>
          </div>

          <Card className="bg-[#211a16] border-[#43362e]">
            <h2 className="mb-2 text-lg font-bold">Today vs same weekday last week</h2>
            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <p>
                Today: <strong>{formatPaise(report.todaySummary.totalPaise, lang)}</strong> ({report.todaySummary.orders} {labels.orders})
              </p>
              <p>
                Last week: <strong>{formatPaise(report.lastWeekSameDaySummary.totalPaise, lang)}</strong> ({report.lastWeekSameDaySummary.orders} {labels.orders})
              </p>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-3 bg-[#211a16] border-[#43362e]">
              <h2 className="text-lg font-bold">Sales by day</h2>
              <div className="space-y-2">
                {report.byDay.map((d) => (
                  <div key={d.day} className="grid grid-cols-[95px_1fr_auto] items-center gap-2 text-xs">
                    <span>{d.day}</span>
                    <div className="h-3 rounded bg-[#33281f]">
                      <div
                        className="h-full rounded bg-[#ff5a1f]"
                        style={{ width: `${Math.round((d.totalPaise / maxDay) * 100)}%` }}
                      />
                    </div>
                    <span className="font-semibold">{formatPaise(d.totalPaise, lang)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-3 bg-[#211a16] border-[#43362e]">
              <h2 className="text-lg font-bold">{labels['Best sellers today']}</h2>
              <div className="space-y-2">
                {report.byItem.map((i) => (
                  <div key={i.itemId} className="grid grid-cols-[120px_1fr_auto] items-center gap-2 text-xs">
                    <span className="truncate">{i.name}</span>
                    <div className="h-3 rounded bg-[#33281f]">
                      <div
                        className="h-full rounded bg-[#ffc21a]"
                        style={{ width: `${Math.round((i.qty / maxItem) * 100)}%` }}
                      />
                    </div>
                    <span className="font-semibold">
                      {i.qty} · {formatPaise(i.totalPaise, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
              <h2 className="text-base font-bold">By category</h2>
              {report.byCategory.map((c) => (
                <div key={c.category} className="flex justify-between text-sm">
                  <span>{c.category}</span>
                  <span>{c.qty} · {formatPaise(c.totalPaise, lang)}</span>
                </div>
              ))}
            </Card>

            <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
              <h2 className="text-base font-bold">By order type</h2>
              {report.byMode.map((m) => (
                <div key={m.mode} className="flex justify-between text-sm">
                  <span>{m.mode}</span>
                  <span>{m.orders} · {formatPaise(m.totalPaise, lang)}</span>
                </div>
              ))}
            </Card>

            <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
              <h2 className="text-base font-bold">By payment type</h2>
              {report.byPay.map((p) => (
                <div key={p.pay} className="flex justify-between text-sm">
                  <span>{p.pay}</span>
                  <span>{p.orders} · {formatPaise(p.totalPaise, lang)}</span>
                </div>
              ))}
            </Card>
          </div>

          <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
            <h2 className="text-base font-bold">By hour (IST)</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 text-xs">
              {report.byHour.map((h) => (
                <div key={h.hour} className="rounded-lg bg-[#33281f] p-2">
                  <div className="font-bold">{String(h.hour).padStart(2, '0')}:00</div>
                  <div>{h.orders} {labels.orders}</div>
                  <div>{formatPaise(h.totalPaise, lang)}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
            <h2 className="text-base font-bold">Cancelled orders</h2>
            {report.cancellations.length === 0 ? (
              <p className="text-sm text-[#cdbcae]">0</p>
            ) : (
              <div className="space-y-1.5 text-sm">
                {report.cancellations.map((c, idx) => (
                  <div key={idx} className="flex flex-wrap justify-between gap-2 border-t border-[#43362e] pt-1.5">
                    <span>
                      {c.reason} · <em>{c.staffName}</em>
                      {c.paidCancelled > 0 ? ` (${c.paidCancelled} paid)` : ''}
                    </span>
                    <span className="font-semibold">
                      {c.orders} · {formatPaise(c.totalPaise, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
