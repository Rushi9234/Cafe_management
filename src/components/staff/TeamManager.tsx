'use client';

import { useState } from 'react';
import {
  inviteStaffAction,
  updateStaffMemberAction,
} from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import type { StaffRole } from '@/server/auth';
import type { AuditEntryRow, TeamMemberRow } from '@/server/owner';

export interface TeamManagerProps {
  cafeSlug: string;
  initialStaff: TeamMemberRow[];
  initialAudit: AuditEntryRow[];
  labels: Record<string, string>;
}

export function TeamManager({
  cafeSlug,
  initialStaff,
  initialAudit,
  labels,
}: TeamManagerProps) {
  const [members, setMembers] = useState<TeamMemberRow[]>(initialStaff);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('kitchen');
  const [toast, setToast] = useState<string | null>(null);

  const handleInvite = async () => {
    const res = await inviteStaffAction(cafeSlug, { email, name, role });
    if (res.ok) {
      setToast(labels.Saved);
      setEmail('');
      setName('');
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleUpdate = async (
    targetUserId: string,
    nextRole: StaffRole,
    nextActive: boolean
  ) => {
    const res = await updateStaffMemberAction(cafeSlug, {
      targetUserId,
      role: nextRole,
      active: nextActive,
    });
    if (!res.ok) {
      setToast(res.code === 'LAST_OWNER' ? 'Cannot remove last owner' : labels['Try again']);
      return;
    }
    setMembers((prev) =>
      prev.map((m) =>
        m.userId === targetUserId
          ? { ...m, role: nextRole, active: nextActive }
          : m
      )
    );
    setToast(labels.Saved);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{labels.Team}</h1>

      <Card className="space-y-3 bg-[#211a16] border-[#43362e]">
        <h2 className="text-lg font-bold">Invite staff</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={labels.Name}
            aria-label={labels.Name}
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={labels.Email}
            aria-label={labels.Email}
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            aria-label="Role"
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          >
            <option value="kitchen">{labels.Kitchen}</option>
            <option value="manager">{labels.Manager}</option>
            <option value="owner">{labels.Owner}</option>
          </select>
        </div>
        <Button variant="accent" onClick={handleInvite}>
          {labels.Save}
        </Button>
      </Card>

      <div className="space-y-3">
        {members.map((m) => (
          <Card
            key={m.userId}
            className="flex flex-wrap items-center justify-between gap-3 bg-[#211a16] border-[#43362e]"
          >
            <div>
              <p className="font-semibold">{m.name}</p>
              <p className="text-xs text-[#cdbcae]">
                {m.role} · {m.active ? labels.On : labels.Off}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={m.role}
                aria-label={`${m.name} role`}
                onChange={(e) =>
                  void handleUpdate(m.userId, e.target.value as StaffRole, m.active)
                }
                className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
              >
                <option value="kitchen">{labels.Kitchen}</option>
                <option value="manager">{labels.Manager}</option>
                <option value="owner">{labels.Owner}</option>
              </select>
              <Button
                variant={m.active ? 'danger' : 'primary'}
                onClick={() => void handleUpdate(m.userId, m.role, !m.active)}
              >
                {m.active ? labels.Off : labels.On}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-2 bg-[#211a16] border-[#43362e]">
        <h2 className="text-lg font-bold">{labels['Change log']}</h2>
        {initialAudit.length === 0 ? (
          <p className="text-sm text-[#cdbcae]">{labels['No changes yet.']}</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {initialAudit.map((a) => (
              <li key={a.id} className="border-t border-[#43362e] pt-1.5">
                <strong>{a.action}</strong> · {JSON.stringify(a.details)}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
