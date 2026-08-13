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

const columnHelper = createColumnHelper<DocumentVersionDto>();

export function DocumentVersionsTable({
  rows,
}: {
  rows: DocumentVersionDto[];
}) {
  const [error, setError] = useState<string | null>(null);

  const columns = [
    columnHelper.accessor('versionNumber', { header: 'Version' }),
    columnHelper.accessor('createdAt', {
      header: 'Uploaded',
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
        <p role="alert" style={{ color: '#8b1e1e' }}>
          {error}
        </p>
      ) : null}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  style={{
                    textAlign: 'left',
                    borderBottom: '1px solid #ddd',
                    padding: '0.5rem 0.4rem',
                  }}
                >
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
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  style={{
                    borderBottom: '1px solid #eee',
                    padding: '0.65rem 0.4rem',
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
