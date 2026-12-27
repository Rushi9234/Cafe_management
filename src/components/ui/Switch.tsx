'use client';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-[44px] w-[68px] items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--acc)] ${
        checked ? 'bg-[#2b9b4a]' : 'bg-[var(--line)]'
      }`}
    >
      <span
        className={`block h-9 w-9 rounded-full bg-white transition-transform duration-200 ${
          checked ? 'translate-x-[24px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
