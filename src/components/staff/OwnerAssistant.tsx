'use client';

import { useState } from 'react';
import { askAssistantAction } from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Lang } from '@/lib/i18n';
import type { AssistantAnswer } from '@/server/assistant';

export interface OwnerAssistantProps {
  cafeSlug: string;
  lang: Lang;
  connected: boolean;
  labels: {
    title: string;
    notConnected: string;
    placeholder: string;
    ask: string;
    tryAgain: string;
  };
}

export function OwnerAssistant({
  cafeSlug,
  lang,
  connected,
  labels,
}: OwnerAssistantProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAsk = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    const res = await askAssistantAction(cafeSlug, question, lang);
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(labels.tryAgain);
      return;
    }
    setAnswer(res.data);
  };

  return (
    <Card className="space-y-3 bg-[#211a16] border-[#43362e]">
      <h2 className="text-lg font-bold">{labels.title}</h2>

      {!connected ? (
        <p className="text-sm text-[#cdbcae]">{labels.notConnected}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={labels.placeholder}
              aria-label={labels.title}
              maxLength={300}
              className="min-h-[44px] min-w-[200px] flex-1 rounded-xl border border-[#43362e] bg-[#14100e] px-3"
            />
            <Button variant="accent" onClick={handleAsk} disabled={loading}>
              {loading ? '...' : labels.ask}
            </Button>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-[#ff9a7c]">
              {error}
            </p>
          ) : null}

          {answer ? (
            <div className="space-y-2 rounded-xl bg-[#33281f] p-3 text-sm">
              <p className="text-xs text-[#cdbcae]">
                {answer.fromDate} → {answer.toDate} · {answer.reportUsed}
              </p>
              <p>{answer.text}</p>
              {answer.rows.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <tbody>
                    {answer.rows.map((r, idx) => (
                      <tr key={idx} className="border-t border-[#43362e]">
                        <td className="py-1">{r.label}</td>
                        <td className="py-1 text-right">{r.count}</td>
                        <td className="py-1 text-right font-semibold">{r.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}
