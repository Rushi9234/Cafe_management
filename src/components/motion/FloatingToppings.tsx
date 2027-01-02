import type { CSSProperties } from 'react';
import type { CafeSlug } from '@/themes/types';

export interface FloatingToppingsProps {
  slug: CafeSlug;
}

function BurgerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      {/* Top sesame bun */}
      <path d="M12 36c0-14 13-24 28-24s28 10 28 24H12z" fill="#f4a438" />
      <ellipse cx="28" cy="22" rx="2.6" ry="1.4" fill="#fff5d6" />
      <ellipse cx="42" cy="18" rx="2.6" ry="1.4" fill="#fff5d6" />
      <ellipse cx="53" cy="24" rx="2.6" ry="1.4" fill="#fff5d6" />
      {/* Lettuce wave */}
      <path
        d="M9 38q8-5 15 0t16 0 16 0 15 0v5H9v-5z"
        fill="#4eb848"
      />
      {/* Melted cheese */}
      <path d="M12 42h56l-10 8-10-6-8 7-10-7-10 5-8-7z" fill="#ffc21a" />
      {/* Grilled patty */}
      <rect x="11" y="45" width="58" height="10" rx="5" fill="#6b2b18" />
      {/* Bottom bun */}
      <path d="M13 56h54c0 8-8 12-27 12s-27-4-27-12z" fill="#e28d26" />
    </svg>
  );
}

function FriesIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      {/* Golden fries */}
      <rect x="20" y="14" width="7" height="32" rx="2.5" fill="#ffd23f" transform="rotate(-12 23 30)" />
      <rect x="29" y="10" width="7" height="34" rx="2.5" fill="#ffc21a" transform="rotate(-4 32 27)" />
      <rect x="38" y="8" width="7" height="36" rx="2.5" fill="#ffe169" />
      <rect x="47" y="11" width="7" height="34" rx="2.5" fill="#ffc21a" transform="rotate(6 50 28)" />
      <rect x="54" y="16" width="7" height="30" rx="2.5" fill="#f4a438" transform="rotate(14 57 31)" />
      {/* Striped red cup */}
      <path d="M18 36h44l-6 34H24L18 36z" fill="#d92d20" />
      <path d="M23 43h34l-1.5 7H24.5L23 43z" fill="#ffc21a" />
    </svg>
  );
}

function PizzaSliceIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      <path d="M14 22c18-10 38-10 52 0L40 70 14 22z" fill="#ffc21a" />
      <path d="M12 20c18-11 40-11 56 0l-4 7c-14-8-34-8-48 0l-4-7z" fill="#d9822b" />
      <circle cx="34" cy="34" r="4.5" fill="#d92d20" />
      <circle cx="48" cy="36" r="4" fill="#d92d20" />
      <circle cx="40" cy="49" r="4.2" fill="#d92d20" />
      <path d="M39 27c4 1 6 5 3 8-4 1-6-3-3-8z" fill="#3fa34d" />
    </svg>
  );
}

function ChaiCupIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      {/* Steam wisps */}
      <path d="M30 22c-3-5 3-8 0-13" stroke="#ffe25a" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M41 20c-3-5 3-8 0-13" stroke="#ffe25a" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M51 23c-3-5 3-8 0-13" stroke="#ffe25a" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      {/* Cup body */}
      <path d="M22 30h36l-4 34c-1 4-5 6-14 6s-13-2-14-6l-4-34z" fill="#c9793b" />
      <ellipse cx="40" cy="30" rx="18" ry="4.5" fill="#6b3416" />
      <ellipse cx="40" cy="31" rx="14" ry="3" fill="#dfa05e" />
    </svg>
  );
}

function WaffleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      <rect x="14" y="14" width="52" height="52" rx="12" fill="#e59e4c" />
      <rect x="21" y="21" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="35" y="21" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="49" y="21" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="21" y="35" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="35" y="35" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="49" y="35" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="21" y="49" width="10" height="10" rx="2.5" fill="#b36a23" />
      <rect x="35" y="49" width="10" height="10" rx="2.5" fill="#b36a23" />
      {/* Dripping chocolate glaze */}
      <path d="M14 26c0-7 5-12 12-12h28c7 0 12 5 12 12v4c-5 5-8 1-12 6s-7 2-12 8-8-4-14 2-14-3-14-9v-11z" fill="#3a160b" opacity="0.92" />
    </svg>
  );
}

function ChocoBowlIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      {/* Cream & berry scoop */}
      <circle cx="33" cy="30" r="12" fill="#5e2a18" />
      <circle cx="47" cy="31" r="11" fill="#ffb27d" />
      <circle cx="40" cy="23" r="6" fill="#d92d20" />
      {/* Bowl */}
      <path d="M14 36h52c0 18-11 30-26 30S14 54 14 36z" fill="#c9470d" />
      <path d="M26 65h28v5H26z" fill="#8b2d07" />
    </svg>
  );
}

/**
 * Floating food items sit behind hero text (z-0) and ignore pointer events
 * so they never block buttons or overlap interactive text.
 * Combines gentle idle float animation + scroll-linked parallax (`--sy`).
 */
export function FloatingToppings({ slug }: FloatingToppingsProps) {
  if (slug === 'bombay') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-90"
      >
        {/* Floating Burger (top-right) */}
        <div
          className="floating-topping absolute right-4 top-5 w-14 sm:right-10 sm:top-6 sm:w-20"
          style={{ ['--k' as string]: '-0.22', ['--kx' as string]: '0.06', ['--kr' as string]: '0.18' } as CSSProperties}
        >
          <div className="float-bob" style={{ ['--fd' as string]: '5.2s', ['--fdelay' as string]: '0s' } as CSSProperties}>
            <BurgerIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]" />
          </div>
        </div>

        {/* Floating Fries Cup (bottom-right near disc edge) */}
        <div
          className="floating-topping absolute bottom-6 right-[36%] w-12 sm:bottom-8 sm:right-[42%] sm:w-16"
          style={{ ['--k' as string]: '0.26', ['--kx' as string]: '-0.05', ['--kr' as string]: '-0.2' } as CSSProperties}
        >
          <div className="float-bob" style={{ ['--fd' as string]: '6.1s', ['--fdelay' as string]: '-1.4s' } as CSSProperties}>
            <FriesIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]" />
          </div>
        </div>

        {/* Floating Pizza Slice (mid-left edge on desktop, subtle top-left corner on mobile) */}
        <div
          className="floating-topping absolute left-[48%] top-4 w-11 opacity-80 md:left-auto md:right-[44%] md:top-10 md:w-16"
          style={{ ['--k' as string]: '-0.16', ['--kx' as string]: '-0.04', ['--kr' as string]: '0.25' } as CSSProperties}
        >
          <div className="float-bob" style={{ ['--fd' as string]: '4.8s', ['--fdelay' as string]: '-0.8s' } as CSSProperties}>
            <PizzaSliceIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.4)]" />
          </div>
        </div>

        {/* Floating Chai Cup (bottom-right) */}
        <div
          className="floating-topping hidden sm:block sm:absolute sm:bottom-8 sm:right-6 sm:w-14"
          style={{ ['--k' as string]: '0.18', ['--kx' as string]: '0.04', ['--kr' as string]: '-0.14' } as CSSProperties}
        >
          <div className="float-bob" style={{ ['--fd' as string]: '5.8s', ['--fdelay' as string]: '-2.1s' } as CSSProperties}>
            <ChaiCupIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.4)]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-90"
    >
      {/* Floating Belgian Waffle */}
      <div
        className="floating-topping absolute right-4 top-5 w-14 sm:right-10 sm:top-6 sm:w-20"
        style={{ ['--k' as string]: '-0.2', ['--kx' as string]: '0.05', ['--kr' as string]: '0.16' } as CSSProperties}
      >
        <div className="float-bob" style={{ ['--fd' as string]: '5.4s', ['--fdelay' as string]: '0s' } as CSSProperties}>
          <WaffleIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />
        </div>
      </div>

      {/* Floating Choco Bowl */}
      <div
        className="floating-topping absolute bottom-6 right-[38%] w-12 sm:bottom-8 sm:right-[43%] sm:w-16"
        style={{ ['--k' as string]: '0.24', ['--kx' as string]: '-0.05', ['--kr' as string]: '-0.18' } as CSSProperties}
      >
        <div className="float-bob" style={{ ['--fd' as string]: '6.2s', ['--fdelay' as string]: '-1.6s' } as CSSProperties}>
          <ChocoBowlIcon className="h-full w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]" />
        </div>
      </div>

      {/* Floating Caramel Droplet & Chocolate Square */}
      <div
        className="floating-topping absolute left-[52%] top-6 w-10 md:left-auto md:right-[44%] md:top-12 md:w-12"
        style={{ ['--k' as string]: '-0.14', ['--kx' as string]: '0.03', ['--kr' as string]: '0.22' } as CSSProperties}
      >
        <div className="float-bob" style={{ ['--fd' as string]: '4.9s', ['--fdelay' as string]: '-0.9s' } as CSSProperties}>
          <svg viewBox="0 0 60 60" className="h-full w-full drop-shadow-md">
            <rect x="10" y="10" width="40" height="40" rx="8" fill="#2e1209" />
            <rect x="16" y="16" width="12" height="12" rx="3" fill="#6b341e" />
            <rect x="32" y="32" width="12" height="12" rx="3" fill="#6b341e" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Ambient side-margin floating foods for menu sections on wider screens.
 * Glides vertically with scroll (`--sy`) without blocking content or creating horizontal overflow.
 */
export function FloatingScrollFoods({ slug }: FloatingToppingsProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden opacity-25 xl:block"
    >
      {slug === 'bombay' ? (
        <>
          <div
            className="floating-topping absolute left-4 top-[38%] w-16"
            style={{ ['--k' as string]: '-0.12', ['--kr' as string]: '0.12' } as CSSProperties}
          >
            <div className="float-bob" style={{ ['--fd' as string]: '6.6s' } as CSSProperties}>
              <BurgerIcon className="h-full w-full" />
            </div>
          </div>
          <div
            className="floating-topping absolute right-4 top-[56%] w-16"
            style={{ ['--k' as string]: '-0.16', ['--kr' as string]: '-0.15' } as CSSProperties}
          >
            <div className="float-bob" style={{ ['--fd' as string]: '7.2s', ['--fdelay' as string]: '-2s' } as CSSProperties}>
              <FriesIcon className="h-full w-full" />
            </div>
          </div>
          <div
            className="floating-topping absolute left-6 top-[78%] w-14"
            style={{ ['--k' as string]: '-0.1', ['--kr' as string]: '0.18' } as CSSProperties}
          >
            <div className="float-bob" style={{ ['--fd' as string]: '5.9s', ['--fdelay' as string]: '-1s' } as CSSProperties}>
              <PizzaSliceIcon className="h-full w-full" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div
            className="floating-topping absolute left-4 top-[38%] w-16"
            style={{ ['--k' as string]: '-0.12', ['--kr' as string]: '0.12' } as CSSProperties}
          >
            <div className="float-bob" style={{ ['--fd' as string]: '6.6s' } as CSSProperties}>
              <WaffleIcon className="h-full w-full" />
            </div>
          </div>
          <div
            className="floating-topping absolute right-4 top-[56%] w-16"
            style={{ ['--k' as string]: '-0.16', ['--kr' as string]: '-0.15' } as CSSProperties}
          >
            <div className="float-bob" style={{ ['--fd' as string]: '7.2s', ['--fdelay' as string]: '-2s' } as CSSProperties}>
              <ChocoBowlIcon className="h-full w-full" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
