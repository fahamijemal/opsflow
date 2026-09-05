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
    columnHelper.accessor('tags', {
      header: 'Tags',
      cell: (info) => {
        const tags = info.getValue();
        if (!tags || tags.length === 0) return <span className="text-xs text-opsflow-text-secondary">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span key={tag} className="inline-flex rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                #{tag}
              </span>
            ))}
          </div>
        );
      },
    }),
    columnHelper.accessor('expiresAt', {
      header: 'Expiration Status',
      cell: (info) => {
        const expiresAt = info.getValue();
        if (!expiresAt) return <span className="text-xs text-opsflow-text-secondary">No expiration</span>;
        
        const expDate = new Date(expiresAt);
        const now = new Date();
        const alertDays = info.row.original.alertDaysBefore ?? 30;
        const daysDiff = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 3600 * 24));

        if (daysDiff < 0) {
          return (
            <span className="inline-flex rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950/50 dark:text-red-300">
              Expired ({expDate.toLocaleDateString()})
            </span>
          );
        }
        if (daysDiff <= alertDays) {
          return (
            <span className="inline-flex rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              Expiring in {daysDiff}d
            </span>
          );
        }
        return (
          <span className="inline-flex rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            Active ({expDate.toLocaleDateString()})
          </span>
        );
      },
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
