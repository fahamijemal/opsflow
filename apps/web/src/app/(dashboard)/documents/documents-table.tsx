'use client';

import React from 'react';
import type { DocumentDto } from '@opsflow/shared';
import Link from 'next/link';
import { DocumentLinkCell } from './document-link';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const columnHelper = createColumnHelper<DocumentDto>();

export function DocumentsTable({
  rows,
  footer,
  linkLabels,
}: {
  rows: DocumentDto[];
  footer?: React.ReactNode;
  linkLabels?: Record<string, string>;
}) {
  const columns = [
    columnHelper.accessor('title', {
      header: 'Title',
      cell: (info) => (
        <Link
          href={`/documents/${info.row.original.id}`}
          className="font-medium text-opsflow-text-primary hover:text-opsflow-sidebar-accent"
        >
          {info.getValue()}
        </Link>
      ),
    }),
    columnHelper.accessor('category', {
      header: 'Category',
      cell: (info) => (
        <span className="inline-flex rounded-full bg-opsflow-page-bg px-2.5 py-0.5 text-xs font-medium text-opsflow-text-secondary">
          {info.getValue()}
        </span>
      ),
    }),
    columnHelper.display({
      id: 'linked',
      header: 'Linked To',
      cell: (info) => {
        const row = info.row.original;
        const key =
          row.linkedEntityType && row.linkedEntityId
            ? `${row.linkedEntityType}:${row.linkedEntityId}`
            : '';
        return (
          <DocumentLinkCell
            type={row.linkedEntityType}
            id={row.linkedEntityId}
            label={key ? linkLabels?.[key] : null}
          />
        );
      },
    }),
    columnHelper.accessor('uploadedByName', {
      header: 'Uploaded By',
      cell: (info) => info.getValue() || info.row.original.uploadedBy,
    }),
    columnHelper.accessor('version', {
      header: 'Version',
      cell: (info) => (
        <span className="inline-flex min-w-[2rem] justify-center rounded bg-opsflow-page-bg px-1.5 py-0.5 text-xs font-medium text-opsflow-text-secondary">
          {`v${info.getValue()}`}
        </span>
      ),
    }),
    columnHelper.accessor('createdAt', {
      header: 'Date',
      cell: (info) =>
        new Date(info.getValue()).toLocaleDateString(undefined, {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }),
    }),
  ];

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <DataTableShell footer={footer}>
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
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}
