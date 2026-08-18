import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  className?: string;
};

/** Horizontal filter row for list pages (DS list screens). */
export function FilterBar({ children, className = '' }: Props) {
  return (
    <div
      className={`mb-4 flex flex-wrap items-end gap-3 rounded-card border border-opsflow-border bg-opsflow-surface p-4 ${className}`}
    >
      {children}
    </div>
  );
}
