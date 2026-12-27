'use client';

import { useActionState } from 'react';
import { setPasswordAction, type SetPasswordState } from '@/app/staff/set-password/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface SetPasswordFormProps {
  labels: Record<string, string>;
}

const INITIAL: SetPasswordState = { status: 'idle' };

export function SetPasswordForm({ labels }: SetPasswordFormProps) {
  const [state, dispatch, pending] = useActionState(setPasswordAction, INITIAL);

  return (
    <Card className="mx-auto w-full max-w-md space-y-4 bg-[#211a16] border-[#43362e] p-6 text-[#fff7ee]">
      <h1 className="text-2xl font-bold">{labels['Set password']}</h1>

      {state.messageKey ? (
        <p role="alert" className="rounded-xl bg-[#4b2015] px-3 py-2 text-sm text-[#ff9a7c]">
          {labels[state.messageKey] ?? state.messageKey}
        </p>
      ) : null}

      <form action={dispatch} className="space-y-4">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{labels.Password}</span>
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={12}
            required
            className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{labels['Confirm password']}</span>
          <input
            type="password"
            name="confirm"
            autoComplete="new-password"
            minLength={12}
            required
            className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
          />
        </label>
        <Button type="submit" variant="accent" size="lg" className="w-full" disabled={pending}>
          {labels.Save}
        </Button>
      </form>
    </Card>
  );
}
