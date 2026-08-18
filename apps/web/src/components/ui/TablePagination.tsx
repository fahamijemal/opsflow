'use client';

type Props = {
  page: number;
  pageSize: number;
  total: number;
  /** Rows returned on the current page (for "Showing X to Y"). */
  rowCount: number;
  onPageChange: (page: number) => void;
};

function pageNumbers(current: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  for (const p of [current - 1, current, current + 1]) {
    if (p > 1 && p < totalPages && !pages.includes(p)) pages.push(p);
  }
  if (current < totalPages - 2) pages.push('ellipsis');
  if (totalPages > 1 && !pages.includes(totalPages)) pages.push(totalPages);
  return pages;
}

const btnClass =
  'rounded-card border border-opsflow-border px-3 py-1 disabled:opacity-40';

function PaginationControls({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={page <= 1}
        className={btnClass}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </button>
      {pageNumbers(page, totalPages).map((item, idx) =>
        item === 'ellipsis' ? (
          <span
            key={`ellipsis-${idx}`}
            className="px-1 text-opsflow-text-muted"
            aria-hidden
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            className={
              item === page
                ? 'min-w-[2rem] rounded-card border border-opsflow-sidebar-accent bg-opsflow-sidebar-accent px-2 py-1 text-sm font-medium text-white'
                : `${btnClass} min-w-[2rem] px-2`
            }
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        disabled={page >= totalPages}
        className={btnClass}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </div>
  );
}

/** Footer row for `DataTableShell` — design-system list pagination. */
export function TablePaginationFooter({
  page,
  pageSize,
  total,
  rowCount,
  onPageChange,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + (rowCount ? 1 : 0);
  const to = (page - 1) * pageSize + rowCount;

  return (
    <>
      <span>
        Showing {from} to {to} of {total} entries
      </span>
      {totalPages > 1 ? (
        <PaginationControls
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      ) : null}
    </>
  );
}

/** Standalone bar below lists that are not wrapped in `DataTableShell`. */
export function TablePaginationBar({
  page,
  pageSize,
  total,
  rowCount,
  onPageChange,
}: Props) {
  if (total === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-opsflow-text-secondary">
      <TablePaginationFooter
        page={page}
        pageSize={pageSize}
        total={total}
        rowCount={rowCount}
        onPageChange={onPageChange}
      />
    </div>
  );
}
