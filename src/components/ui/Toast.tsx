'use client';

export interface ToastProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

/**
 * Positioned above both the mobile bottom nav and sticky cart bar (bottom-36 on mobile)
 * so it never overlaps interactive bottom controls (Decision 8).
 */
export function Toast({ message, actionLabel, onAction, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-36 left-1/2 z-40 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-xl border border-white/25 bg-[var(--night)] px-4 py-2 text-sm font-medium text-white shadow-xl md:bottom-6"
    >
      <span>{message}</span>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[36px] rounded-lg bg-white px-3 text-xs font-bold text-[#111] focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
        >
          {actionLabel}
        </button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close"
          className="min-h-[36px] min-w-[36px] rounded-lg px-2 text-xs text-white/80 hover:text-white"
        >
          ✕
        </button>
      ) : null}
    </div>
  );
}
