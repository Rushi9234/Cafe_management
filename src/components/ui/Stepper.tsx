'use client';

export interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  decrementLabel: string;
  incrementLabel: string;
}

export function Stepper({
  value,
  min = 0,
  max = 20,
  onChange,
  decrementLabel,
  incrementLabel,
}: StepperProps) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--soft2)] p-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={decrementLabel}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-lg font-bold text-[var(--ink)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
      >
        −
      </button>
      <span className="min-w-[28px] text-center text-base font-bold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={incrementLabel}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-lg font-bold text-[var(--ink)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
      >
        +
      </button>
    </div>
  );
}
