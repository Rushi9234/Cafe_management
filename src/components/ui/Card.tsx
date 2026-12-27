import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Card({ className = '', children, ...rest }: CardProps) {
  return (
    <section
      className={`rounded-[18px] border border-[var(--line)] bg-[var(--card)] p-4 ${className}`}
      {...rest}
    >
      {children}
    </section>
  );
}
