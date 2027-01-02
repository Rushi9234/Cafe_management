'use client';

import { Card } from '@/components/ui/Card';
import type { SuggestionsResult } from '@/lib/suggestions-engine';

export interface SuggestionsCardProps {
  result: SuggestionsResult;
  labels: {
    title: string;
    notEnough: string;
    needThreshold: string;
  };
}

export function SuggestionsCard({ result, labels }: SuggestionsCardProps) {
  return (
    <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{labels.title}</h2>
        <span className="text-xs text-[var(--mut)]">
          {result.orderCount} · {result.dayCount}d
        </span>
      </div>
      {!result.ready ? (
        <div className="rounded-xl bg-[var(--bg)] p-3 text-sm text-[var(--mut)]">
          <p className="font-semibold text-[var(--ink)]">{labels.notEnough}</p>
          <p className="mt-0.5 text-xs">{labels.needThreshold}</p>
        </div>
      ) : result.suggestions.length === 0 ? (
        <p className="text-sm text-[var(--mut)]">{labels.notEnough}</p>
      ) : (
        <ul className="space-y-2">
          {result.suggestions.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-[var(--bg)] p-3 text-sm"
            >
              <span className="flex-1 text-[var(--ink)]">{s.text}</span>
              <span className="rounded-lg bg-[var(--soft2)] px-2.5 py-1 text-xs font-bold text-[var(--main)]">
                {s.metric}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
