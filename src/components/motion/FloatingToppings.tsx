import type { CafeSlug } from '@/themes/types';

export interface FloatingToppingsProps {
  slug: CafeSlug;
}

/**
 * Decorative toppings sit behind hero text (z-0) and ignore pointer events
 * so they never block buttons or overlap interactive text (Decision 8).
 */
export function FloatingToppings({ slug }: FloatingToppingsProps) {
  if (slug === 'bombay') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-85"
      >
        <svg
          viewBox="0 0 60 60"
          className="floating-topping absolute right-6 top-6 w-12"
          style={{ ['--k' as string]: '-0.18' }}
        >
          <path d="M30 6c14 6 20 22 10 38-12 8-28 2-30-14 0-12 8-20 20-24z" fill="#3fa34d" />
        </svg>
        <svg
          viewBox="0 0 60 60"
          className="floating-topping absolute bottom-10 right-[18%] w-14"
          style={{ ['--k' as string]: '0.22' }}
        >
          <circle cx="30" cy="30" r="22" fill="#e03a26" />
          <circle cx="30" cy="30" r="15" fill="#ff6f59" />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-85"
    >
      <svg
        viewBox="0 0 60 60"
        className="floating-topping absolute right-8 top-8 w-12"
        style={{ ['--k' as string]: '-0.16' }}
      >
        <rect x="10" y="10" width="40" height="40" rx="8" fill="#2e1209" />
        <rect x="16" y="16" width="12" height="12" rx="3" fill="#5e2a18" />
      </svg>
      <svg
        viewBox="0 0 60 60"
        className="floating-topping absolute bottom-8 right-[20%] w-10"
        style={{ ['--k' as string]: '0.2' }}
      >
        <path d="M30 6c12 16 18 26 18 35a18 18 0 1 1-36 0c0-9 6-19 18-35z" fill="#c9470d" />
      </svg>
    </div>
  );
}
