'use client';

import React from 'react';
import type { DocumentDto } from '@opsflow/shared';
import { formatDocumentLink } from './document-link';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';

const columnHelper = createColumnHelper<DocumentDto>();

const columns = [
  columnHelper.accessor('title', {
    header: 'Title',
    cell: (info) => (
      <a href={`/documents/${info.row.original.id}`}>{info.getValue()}</a>
    ),
  }),
  columnHelper.accessor('category', { header: 'Category' }),
  columnHelper.accessor('version', { header: 'Version' }),
  columnHelper.display({
    id: 'linked',
    header: 'Linked',
    cell: (info) =>
      formatDocumentLink(
        info.row.original.linkedEntityType,
        info.row.original.linkedEntityId,
      ),
  }),
  columnHelper.accessor('createdAt', {
    header: 'Uploaded',
    cell: (info) => new Date(info.getValue()).toLocaleString(),
  }),
];

export function DocumentsTable({ rows }: { rows: DocumentDto[] }) {
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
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
  );
}
