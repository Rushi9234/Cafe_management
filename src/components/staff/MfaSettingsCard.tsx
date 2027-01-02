'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  enrollTotpAction,
  listMfaStatusAction,
  unenrollTotpAction,
  verifyTotpEnrollmentAction,
} from '@/app/staff/[cafe]/mfa-actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { encodeQrToSvg } from '@/lib/qr';

export interface MfaSettingsCardProps {
  cafeSlug: string;
  labels: Record<string, string>;
  onToast: (msg: string) => void;
}

export function MfaSettingsCard({
  cafeSlug,
  labels,
  onToast,
}: MfaSettingsCardProps) {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    uri: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await listMfaStatusAction(cafeSlug);
      if (!active) return;
      if (res.ok) {
        setEnabled(res.data.enabled);
        setFactorId(res.data.factorId);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [cafeSlug]);

  const enrollUri = enrollData?.uri ?? '';
  const qrDataUrl = useMemo(() => {
    if (!enrollUri) return null;
    try {
      const svg = encodeQrToSvg(enrollUri, 2);
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return null;
    }
  }, [enrollUri]);

  const handleStartEnroll = async () => {
    setBusy(true);
    const res = await enrollTotpAction(cafeSlug);
    setBusy(false);
    if (!res.ok) {
      onToast(labels['Try again'] ?? 'Try again');
      return;
    }
    setEnrollData(res.data);
    setCode('');
  };

  const handleConfirmEnroll = async () => {
    if (!enrollData) return;
    setBusy(true);
    const res = await verifyTotpEnrollmentAction(
      cafeSlug,
      enrollData.factorId,
      code
    );
    setBusy(false);
    if (!res.ok) {
      onToast(
        res.code === 'BAD_CODE'
          ? labels['Invalid code. Try again.'] ?? 'Invalid code. Try again.'
          : labels['Try again'] ?? 'Try again'
      );
      return;
    }
    setEnabled(true);
    setFactorId(enrollData.factorId);
    setEnrollData(null);
    setCode('');
    onToast(labels['2FA enabled successfully.'] ?? '2FA enabled successfully.');
  };

  const handleRemove = async () => {
    if (!factorId) return;
    setBusy(true);
    const res = await unenrollTotpAction(cafeSlug, factorId);
    setBusy(false);
    if (!res.ok) {
      onToast(labels['Try again'] ?? 'Try again');
      return;
    }
    setEnabled(false);
    setFactorId(null);
    onToast(labels['2FA removed.'] ?? '2FA removed.');
  };

  return (
    <Card className="space-y-4 border-[#43362e] bg-[#211a16] print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">
            {labels['Two-factor security'] ?? 'Two-factor security'}
          </h2>
          <p className="text-xs text-[#cdbcae]">
            {enabled
              ? labels.Enabled ?? 'Enabled'
              : labels['Not enabled'] ?? 'Not enabled'}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            enabled
              ? 'bg-[#1f4d2e] text-[#9bf0b5]'
              : 'bg-[#33281f] text-[#ffc21a]'
          }`}
        >
          {enabled ? labels.Enabled ?? 'Enabled' : labels['Not enabled'] ?? 'Not enabled'}
        </span>
      </div>

      {loading ? null : enabled ? (
        <Button variant="danger" disabled={busy} onClick={handleRemove}>
          {labels['Remove 2FA'] ?? 'Remove 2FA'}
        </Button>
      ) : enrollData ? (
        <div className="space-y-4 rounded-xl border border-[#43362e] bg-[#14100e] p-4">
          <p className="text-sm font-semibold">
            {labels['Scan with Google Authenticator or Authy'] ??
              'Scan with Google Authenticator or Authy'}
          </p>
          {qrDataUrl ? (
            <div className="inline-block rounded-xl bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="2FA authenticator QR code"
                width={176}
                height={176}
                className="h-44 w-44"
              />
            </div>
          ) : null}
          <div className="text-xs">
            <span className="text-[#cdbcae]">
              {labels['Manual key'] ?? 'Manual key'}:{' '}
            </span>
            <code className="break-all rounded bg-[#211a16] px-2 py-0.5 text-[#ffc21a]">
              {enrollData.secret}
            </code>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder={labels['Enter 6-digit code'] ?? 'Enter 6-digit code'}
              aria-label={labels['Enter 6-digit code'] ?? 'Enter 6-digit code'}
              className="min-h-[44px] w-48 rounded-xl border border-[#43362e] bg-[#211a16] px-3 text-base tracking-[0.2em]"
            />
            <Button
              variant="accent"
              disabled={busy || code.length !== 6}
              onClick={handleConfirmEnroll}
            >
              {labels['Confirm & enable'] ?? 'Confirm & enable'}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="accent" disabled={busy} onClick={handleStartEnroll}>
          {labels['Enable 2FA'] ?? 'Enable 2FA'}
        </Button>
      )}
    </Card>
  );
}
