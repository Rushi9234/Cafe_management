'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { confirmAuthAction, type ConfirmState } from '@/app/staff/auth/confirm/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface AuthConfirmFormProps {
  tokenHash: string;
  type: string;
  nextPath: string;
  labels: {
    title: string;
    subtitle: string;
    confirm: string;
    expired: string;
    sendNew: string;
  };
}

const INITIAL: ConfirmState = { status: 'idle' };

export function AuthConfirmForm({
  tokenHash,
  type,
  nextPath,
  labels,
}: AuthConfirmFormProps) {
  const [state, dispatch, pending] = useActionState(confirmAuthAction, INITIAL);
  const missingToken = !tokenHash;

  return (
    <Card className="mx-auto w-full max-w-md space-y-4 bg-[#211a16] border-[#43362e] p-6 text-[#fff7ee]">
      <h1 className="text-2xl font-bold">{labels.title}</h1>
      <p className="text-sm text-[#cdbcae]">{labels.subtitle}</p>

      {missingToken || state.status === 'error' ? (
        <div className="space-y-3">
          <p role="alert" className="rounded-xl bg-[#4b2015] px-3 py-2 text-sm text-[#ff9a7c]">
            {labels.expired}
          </p>
          <Link
            href="/staff/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#33281f] px-4 text-sm font-semibold text-[#fff7ee]"
          >
            {labels.sendNew}
          </Link>
        </div>
      ) : (
        <form action={dispatch} className="space-y-4">
          <input type="hidden" name="tokenHash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="next" value={nextPath} />
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={pending}>
            {labels.confirm}
          </Button>
        </form>
      )}
    </Card>
  );
}
