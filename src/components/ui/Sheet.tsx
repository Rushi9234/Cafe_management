'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}

export function Sheet({ open, onClose, title, closeLabel, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="sheet-dialog fixed inset-x-0 bottom-0 top-auto z-50 m-0 mx-auto w-full max-w-lg rounded-t-2xl border border-[var(--line)] bg-[var(--card)] p-4 text-[var(--ink)] shadow-2xl backdrop:bg-black/60"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[var(--soft2)] px-3 text-sm font-semibold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
        >
          {closeLabel}
        </button>
      </div>
      {children}
    </dialog>
  );
}
