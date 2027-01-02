'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { answerDemoQuestion, type DemoAiResponse } from '@/lib/demo-analytics';
import type { DemoState } from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';

interface DemoAiAssistantCardProps {
  state: DemoState;
  lang: Lang;
}

export function DemoAiAssistantCard({ state, lang }: DemoAiAssistantCardProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<DemoAiResponse | null>(null);

  const runPrompt = (q: string) => {
    const clean = q.trim() || t(lang, 'What sold best this week?');
    setQuestion(q);
    setAnswer(answerDemoQuestion(state, clean, lang));
  };

  const quickPrompts = [
    t(lang, 'What sold best this week?'),
    t(lang, 'Which items have low demand?'),
    t(lang, 'Which items sell best by season?'),
    t(lang, 'How can we improve?'),
    t(lang, 'Which hour is busiest?'),
    t(lang, 'Any cancelled orders?'),
  ];

  return (
    <Card className="space-y-3 border-[var(--acc)]/50 bg-[var(--card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{t(lang, 'Ask your data')}</h2>
          <p className="text-xs text-[var(--mut)]">
            {t(
              lang,
              'Ask anything about sales, demand, seasons, tables, or improvements'
            )}
          </p>
        </div>
        <span className="rounded-full border border-[var(--line)] bg-[var(--soft2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
          {t(lang, 'Sample data')}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runPrompt(question);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t(lang, 'What sold best this week?')}
          aria-label={t(lang, 'Ask your data')}
          className="min-h-[44px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base text-[var(--ink)]"
        />
        <Button type="submit" variant="accent">
          {t(lang, 'Ask')}
        </Button>
      </form>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => runPrompt(p)}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold text-[var(--mut)] hover:border-[var(--acc)] hover:text-[var(--ink)]"
          >
            {p}
          </button>
        ))}
      </div>

      {answer && (
        <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-sm">
          <p className="text-xs text-[var(--mut)]">
            {answer.dateRange} · {answer.reportName}
          </p>
          <p className="font-semibold text-[var(--ink)]">{answer.answer}</p>
          {answer.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[var(--mut)]">
                    {Object.keys(answer.rows[0]).map((k) => (
                      <th key={k} className="py-1.5 pr-3">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {answer.rows.map((r, idx) => (
                    <tr key={idx} className="border-b border-[var(--line)]/40">
                      {Object.values(r).map((v, cIdx) => (
                        <td key={cIdx} className="py-1.5 pr-3">
                          {String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
