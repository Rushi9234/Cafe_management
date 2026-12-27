'use client';

import { useActionState, useState } from 'react';
import {
  requestResetAction,
  signInAction,
  verifyMfaAction,
  type LoginActionState,
} from '@/app/staff/login/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface StaffLoginFormProps {
  labels: Record<string, string>;
}

const INITIAL: LoginActionState = { status: 'idle' };

export function StaffLoginForm({ labels }: StaffLoginFormProps) {
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [loginState, loginDispatch, loginPending] = useActionState(signInAction, INITIAL);
  const [mfaState, mfaDispatch, mfaPending] = useActionState(verifyMfaAction, INITIAL);
  const [resetState, resetDispatch, resetPending] = useActionState(requestResetAction, INITIAL);

  const activeMfa = loginState.status === 'mfa' || mfaState.status === 'mfa';
  const factorId = mfaState.factorId ?? loginState.factorId ?? '';
  const msgKey =
    mode === 'reset'
      ? resetState.messageKey
      : activeMfa
        ? mfaState.messageKey
        : loginState.messageKey;

  return (
    <Card className="mx-auto w-full max-w-md space-y-5 bg-[#211a16] text-[#fff7ee] border-[#43362e] p-6">
      <h1 className="text-2xl font-bold">{labels['Staff sign-in']}</h1>

      {msgKey ? (
        <p
          role="alert"
          className="rounded-xl border border-[#43362e] bg-[#33281f] px-3 py-2 text-sm"
        >
          {labels[msgKey] ?? msgKey}
        </p>
      ) : null}

      {activeMfa ? (
        <form action={mfaDispatch} className="space-y-4">
          <input type="hidden" name="factorId" value={factorId} />
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{labels['Two-step code']}</span>
            <input
              type="text"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6}"
              className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
            />
          </label>
          <Button type="submit" variant="accent" className="w-full" disabled={mfaPending}>
            {labels['Verify code']}
          </Button>
        </form>
      ) : mode === 'login' ? (
        <form action={loginDispatch} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{labels.Email}</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{labels.Password}</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              minLength={12}
              required
              className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
            />
          </label>
          <Button type="submit" variant="accent" className="w-full" disabled={loginPending}>
            {labels['Sign in']}
          </Button>
          <button
            type="button"
            onClick={() => setMode('reset')}
            className="min-h-[44px] w-full text-center text-sm text-[#cdbcae] underline"
          >
            {labels['Reset password']}
          </button>
        </form>
      ) : (
        <form action={resetDispatch} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{labels.Email}</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-base text-white"
            />
          </label>
          <Button type="submit" variant="accent" className="w-full" disabled={resetPending}>
            {labels['Reset password']}
          </Button>
          <button
            type="button"
            onClick={() => setMode('login')}
            className="min-h-[44px] w-full text-center text-sm text-[#cdbcae] underline"
          >
            {labels['Sign in']}
          </button>
        </form>
      )}
    </Card>
  );
}
