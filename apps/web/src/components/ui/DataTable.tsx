import React, { type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

/** White surface table wrapper matching DS list screens. */
export function DataTableShell({ children, footer, className = '' }: Props) {
  return (
    <div
      className={`overflow-hidden rounded-card border border-opsflow-border bg-opsflow-surface shadow-card ${className}`}
    >
      <div className="overflow-x-auto">{children}</div>
      {footer ? (
        <div className="flex items-center justify-between border-t border-opsflow-border px-4 py-3 text-sm text-opsflow-text-secondary">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export const dataTableClassName =
  'w-full border-collapse text-left text-sm text-opsflow-text-primary';

export const dataTableHeadClassName =
  'border-b border-opsflow-border bg-opsflow-page-bg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-opsflow-text-secondary';

export const dataTableCellClassName =
  'border-b border-opsflow-border px-4 py-3.5 align-middle';
