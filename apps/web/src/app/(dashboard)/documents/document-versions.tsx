'use client';

import React, { useState } from 'react';
import type { DocumentVersionDto } from '@opsflow/shared';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ApiError, apiDownload } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const columnHelper = createColumnHelper<DocumentVersionDto>();

export function DocumentVersionsTable({
  rows,
  currentVersion,
}: {
  rows: DocumentVersionDto[];
  currentVersion?: number;
}) {
  const [error, setError] = useState<string | null>(null);

  const columns = [
    columnHelper.accessor('versionNumber', {
      header: 'Version',
      cell: (info) => {
        const n = info.getValue();
        return (
          <span className="inline-flex items-center gap-2">
            {`v${n}`}
            {currentVersion !== undefined && n === currentVersion ? (
              <StatusBadge status="CURRENT" />
            ) : null}
          </span>
        );
      },
    }),
    columnHelper.accessor('uploadedBy', { header: 'Uploaded by' }),
    columnHelper.accessor('createdAt', {
      header: 'Date',
      cell: (info) => new Date(info.getValue()).toLocaleString(),
    }),
    columnHelper.display({
      id: 'download',
      header: 'Download',
      cell: (info) => {
        const row = info.row.original;
        return (
          <button
            type="button"
            className="text-sm text-opsflow-sidebar-accent hover:underline"
            onClick={async () => {
              setError(null);
              try {
                await apiDownload(
                  row.fileUrl,
                  `document-v${row.versionNumber}`,
                );
              } catch (err) {
                setError(
                  err instanceof ApiError
                    ? err.message
                    : 'Download failed',
                );
              }
            }}
          >
            Download
          </button>
        );
      },
    }),
  ];

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-opsflow-danger">
          {error}
        </p>
      ) : null}
      <DataTableShell>
        <table className={dataTableClassName}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id} className={dataTableHeadClassName}>
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-opsflow-page-bg/80">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={dataTableCellClassName}>
                    {flexRender(
                      cell.column.columnDef.cell,
                      cell.getContext(),
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
