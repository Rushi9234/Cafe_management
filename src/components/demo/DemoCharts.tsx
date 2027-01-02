'use client';

import { useState } from 'react';
import type {
  CategoryShareItem,
  HourlyDemandPoint,
  RevenuePoint,
  WeeklyModeDay,
} from '@/lib/demo-analytics';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';

export function SparklineSvg({
  values,
  color = 'var(--acc)',
  label,
}: {
  values: number[];
  color?: string;
  label: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const w = 84;
  const h = 30;
  const pad = 3;

  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${w} ${h}`}
      className="h-8 w-20 shrink-0"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
    </svg>
  );
}

export function RevenueComparisonSvg({
  points,
  lang,
  title,
  currentLabel,
  previousLabel,
}: {
  points: RevenuePoint[];
  lang: Lang;
  title: string;
  currentLabel: string;
  previousLabel: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  if (points.length === 0) return null;
  const maxVal = Math.max(
    100,
    ...points.map((p) => Math.max(p.currentPaise, p.previousPaise))
  );
  const w = 460;
  const h = 190;
  const padX = 28;
  const padTop = 16;
  const padBot = 30;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  const coords = (pick: (p: RevenuePoint) => number) =>
    points.map((p, idx) => {
      const x =
        points.length === 1
          ? padX + plotW / 2
          : padX + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - (pick(p) / maxVal) * plotH;
      return { x, y, point: p };
    });

  const curPts = coords((p) => p.currentPaise);
  const prevPts = coords((p) => p.previousPaise);

  const curLine = curPts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const prevLine = prevPts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    curPts.length > 0
      ? `M ${curPts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} ` +
        curPts.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ') +
        ` L ${curPts[curPts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activePoint =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points[points.length - 1];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mut)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--acc)]" />
            {currentLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-[var(--mut)]" />
            {previousLabel}
          </span>
        </div>
        {activePoint && (
          <span className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 font-semibold text-[var(--ink)]">
            {activePoint.label}: {formatPaise(activePoint.currentPaise, lang)} vs{' '}
            {formatPaise(activePoint.previousPaise, lang)}
          </span>
        )}
      </div>

      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${w} ${h}`}
        className="h-48 w-full"
      >
        <title>{title}</title>
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + plotH - ratio * plotH;
          return (
            <line
              key={ratio}
              x1={padX}
              x2={w - padX}
              y1={y}
              y2={y}
              stroke="var(--line)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {areaPath && (
          <path d={areaPath} fill="var(--acc)" fillOpacity="0.16" />
        )}

        <polyline
          fill="none"
          stroke="var(--mut)"
          strokeWidth="1.8"
          strokeDasharray="4 4"
          points={prevLine}
        />

        <polyline
          fill="none"
          stroke="var(--acc)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={curLine}
        />

        {curPts.map((c, idx) => {
          const active = selectedIdx === idx;
          return (
            <g
              key={`${c.point.label}-${idx}`}
              onClick={() => setSelectedIdx(idx)}
              className="cursor-pointer"
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={active ? '5.5' : '3.5'}
                fill={active ? 'var(--acc)' : 'var(--main)'}
                stroke="var(--card)"
                strokeWidth="1.5"
              >
                <title>{`${c.point.label}: ${formatPaise(c.point.currentPaise, lang)}`}</title>
              </circle>
              {(points.length <= 8 || idx % 2 === 0 || idx === points.length - 1) && (
                <text
                  x={c.x}
                  y={h - 8}
                  textAnchor="middle"
                  fontSize="9"
                  fill={active ? 'var(--ink)' : 'var(--mut)'}
                  fontWeight={active ? '700' : '400'}
                >
                  {c.point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const DONUT_COLORS = ['#e3a857', '#ff5a1f', '#2eb872', '#c9470d', '#9c8c7f'];

export function CategoryDonutSvg({
  items,
  lang,
  title,
  selectedCategory = 'all',
  onSelectCategory,
  emptyLabel,
}: {
  items: CategoryShareItem[];
  lang: Lang;
  title: string;
  selectedCategory?: string;
  onSelectCategory?: (rawCategory: string) => void;
  emptyLabel?: string;
}) {
  if (items.length === 0) {
    return emptyLabel ? (
      <p className="py-6 text-center text-xs text-[var(--mut)]">{emptyLabel}</p>
    ) : null;
  }
  const total = Math.max(
    1,
    items.reduce((s, i) => s + i.revenuePaise, 0)
  );
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const segments = items.reduce<
    Array<{
      rawKey: string;
      category: string;
      qty: number;
      revenuePaise: number;
      pct: number;
      dash: number;
      offset: number;
      color: string;
    }>
  >((acc, item, idx) => {
    const prevDashSum = acc.reduce((s, sItem) => s + sItem.dash, 0);
    const frac = item.revenuePaise / total;
    const dash = frac * circumference;
    acc.push({
      ...item,
      rawKey: item.rawCategory ?? item.category,
      dash,
      offset: -prevDashSum,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    });
    return acc;
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center">
        <svg
          role="img"
          aria-label={title}
          viewBox="0 0 120 120"
          className="h-32 w-32 -rotate-90"
        >
          <title>{title}</title>
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--soft2)"
            strokeWidth="16"
          />
          {segments.map((seg) => {
            const dimmed =
              selectedCategory !== 'all' && selectedCategory !== seg.rawKey;
            return (
              <circle
                key={seg.rawKey}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={selectedCategory === seg.rawKey ? '19' : '16'}
                strokeDasharray={`${seg.dash} ${circumference}`}
                strokeDashoffset={seg.offset}
                opacity={dimmed ? 0.35 : 1}
                onClick={
                  onSelectCategory
                    ? () =>
                        onSelectCategory(
                          selectedCategory === seg.rawKey ? 'all' : seg.rawKey
                        )
                    : undefined
                }
                className={onSelectCategory ? 'cursor-pointer transition-opacity' : undefined}
              >
                <title>{`${seg.category}: ${seg.pct}% (${formatPaise(seg.revenuePaise, lang)})`}</title>
              </circle>
            );
          })}
        </svg>
      </div>

      <div className="space-y-2 text-xs">
        {segments.map((seg) => {
          const isSelected = selectedCategory === seg.rawKey;
          const RowTag = onSelectCategory ? 'button' : 'div';
          return (
            <RowTag
              key={seg.rawKey}
              {...(onSelectCategory
                ? {
                    type: 'button' as const,
                    onClick: () =>
                      onSelectCategory(isSelected ? 'all' : seg.rawKey),
                    'aria-pressed': isSelected,
                  }
                : {})}
              className={`block w-full space-y-1 rounded-lg px-2 py-1 text-left transition-colors ${
                isSelected
                  ? 'border border-[var(--acc)] bg-[var(--soft2)]'
                  : onSelectCategory
                    ? 'hover:bg-[var(--bg)]'
                    : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[var(--ink)]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate">{seg.category}</span>
                </span>
                <span className="shrink-0 font-bold text-[var(--mut)]">
                  {seg.pct}% · {formatPaise(seg.revenuePaise, lang)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(4, seg.pct)}%`,
                    backgroundColor: seg.color,
                  }}
                />
              </div>
            </RowTag>
          );
        })}
      </div>
    </div>
  );
}

export function WeeklyModeBarSvg({
  days,
  title,
  dineInLabel,
  takeawayLabel,
}: {
  days: WeeklyModeDay[];
  title: string;
  dineInLabel: string;
  takeawayLabel: string;
}) {
  if (days.length === 0) return null;
  const maxTotal = Math.max(
    1,
    ...days.map((d) => d.dineIn + d.takeaway)
  );
  const w = 320;
  const h = 150;
  const padX = 16;
  const plotH = 104;
  const barW = 24;
  const slotW = (w - padX * 2) / days.length;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--mut)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--main)]" />
          {dineInLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#2eb872]" />
          {takeawayLabel}
        </span>
      </div>
      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${w} ${h}`}
        className="h-40 w-full"
      >
        <title>{title}</title>
        {days.map((d, idx) => {
          const x = padX + idx * slotW + (slotW - barW) / 2;
          const total = d.dineIn + d.takeaway;
          const totalH = (total / maxTotal) * plotH;
          const dineH = total > 0 ? (d.dineIn / total) * totalH : 0;
          const takeH = totalH - dineH;
          const baseY = 122;
          return (
            <g key={`${d.label}-${idx}`}>
              {takeH > 0 && (
                <rect
                  x={x}
                  y={baseY - dineH - takeH}
                  width={barW}
                  height={Math.max(2, takeH)}
                  rx={3}
                  fill="#2eb872"
                >
                  <title>{`${d.label} · ${takeawayLabel}: ${d.takeaway}`}</title>
                </rect>
              )}
              {dineH > 0 && (
                <rect
                  x={x}
                  y={baseY - dineH}
                  width={barW}
                  height={Math.max(2, dineH)}
                  rx={3}
                  fill="var(--main)"
                >
                  <title>{`${d.label} · ${dineInLabel}: ${d.dineIn}`}</title>
                </rect>
              )}
              <text
                x={x + barW / 2}
                y={140}
                textAnchor="middle"
                fontSize="9"
                fill="var(--mut)"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HourlyPeakBarSvg({
  hours,
  lang,
  title,
}: {
  hours: HourlyDemandPoint[];
  lang: Lang;
  title: string;
}) {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  if (hours.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-[var(--mut)]">
        {t(lang, 'No orders yet')}
      </p>
    );
  }
  const maxOrders = Math.max(1, ...hours.map((h) => h.orders));
  const peak = [...hours].sort(
    (a, b) => b.orders - a.orders || b.revenuePaise - a.revenuePaise
  )[0];
  const active =
    hours.find((h) => h.hour === selectedHour) ?? peak;
  const w = 340;
  const h = 148;
  const padX = 14;
  const plotH = 98;
  const slotW = (w - padX * 2) / hours.length;
  const barW = Math.min(24, Math.max(8, slotW - 6));

  return (
    <div className="space-y-2">
      {active && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--mut)]">{t(lang, 'Selected')}</span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 font-semibold text-[var(--ink)]">
            {String(active.hour).padStart(2, '0')}:00 IST · {active.orders}{' '}
            {t(lang, 'orders')} · {formatPaise(active.revenuePaise, lang)}
          </span>
        </div>
      )}
      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${w} ${h}`}
        className="h-40 w-full"
      >
        <title>{title}</title>
        {hours.map((pt, idx) => {
          const x = padX + idx * slotW + (slotW - barW) / 2;
          const barH = Math.max(4, Math.round((pt.orders / maxOrders) * plotH));
          const y = 118 - barH;
          const isSelected = active?.hour === pt.hour;
          return (
            <g
              key={pt.hour}
              onClick={() => setSelectedHour(pt.hour)}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={isSelected ? 'var(--acc)' : 'var(--main)'}
              >
                <title>{`${pt.label}: ${pt.orders} ${t(lang, 'orders')} (${formatPaise(pt.revenuePaise, lang)})`}</title>
              </rect>
              {(hours.length <= 10 || idx % 2 === 0 || isSelected) && (
                <text
                  x={x + barW / 2}
                  y={136}
                  textAnchor="middle"
                  fontSize="9"
                  fill={isSelected ? 'var(--ink)' : 'var(--mut)'}
                  fontWeight={isSelected ? '700' : '400'}
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
