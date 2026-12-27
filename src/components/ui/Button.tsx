import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'ghost' | 'danger';
  size?: 'md' | 'lg';
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-transform active:scale-[0.96] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acc)] cursor-pointer';
  const sizing =
    size === 'lg' ? 'min-h-[52px] px-5 text-lg' : 'min-h-[44px] px-4 text-base';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[var(--btn)] text-[var(--onbtn)]',
    accent: 'bg-[var(--acc)] text-[var(--onacc)]',
    ghost: 'bg-[var(--soft2)] text-[var(--ink)] border border-[var(--line)]',
    danger: 'bg-[var(--redbg,#4b2015)] text-[var(--red,#ff9a7c)]',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizing} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
