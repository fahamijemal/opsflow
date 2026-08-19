'use client';

import React from 'react';
import type { ClientDto } from '@opsflow/shared';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const columnHelper = createColumnHelper<ClientDto>();

export type ClientSortField =
  | 'name'
  | 'email'
  | 'type'
  | 'status'
  | 'createdAt'
  | 'updatedAt';

type Props = {
  rows: ClientDto[];
  canWrite: boolean;
  sort: ClientSortField;
  order: 'asc' | 'desc';
  onSort: (field: ClientSortField) => void;
  onEdit: (row: ClientDto) => void;
  footer?: React.ReactNode;
};

function SortHeader({
  label,
  field,
  sort,
  order,
  onSort,
}: {
  label: string;
  field: ClientSortField;
  sort: ClientSortField;
  order: 'asc' | 'desc';
  onSort: (field: ClientSortField) => void;
}) {
  const active = sort === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="cursor-pointer border-0 bg-transparent p-0 font-semibold uppercase tracking-wide text-opsflow-text-secondary"
    >
      {label}
      {active ? (order === 'asc' ? ' ↑' : ' ↓') : ''}
    </button>
  );
}

export function ClientsTable({
  rows,
  canWrite,
  sort,
  order,
  onSort,
  onEdit,
  footer,
}: Props) {
  const columns = [
    columnHelper.accessor('name', {
      header: () => (
        <SortHeader label="Name" field="name" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => {
        const name = info.getValue();
        const parts = name.trim().split(/\s+/).filter(Boolean);
        const avatar =
          parts.length >= 2
            ? `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
            : name.slice(0, 2).toUpperCase();
        const org = info.row.original.type === 'organization';
        return (
          <Link
            href={`/clients/${info.row.original.id}`}
            className="inline-flex items-center gap-2.5 font-medium text-opsflow-text-primary hover:text-opsflow-sidebar-accent"
          >
            <span
              aria-hidden
              className={`flex h-8 w-8 shrink-0 items-center justify-center text-xs font-semibold ${
                org
                  ? 'rounded-md bg-opsflow-page-bg text-opsflow-text-secondary'
                  : 'rounded-full bg-opsflow-sidebar-bg text-opsflow-sidebar-accent'
              }`}
            >
              {avatar}
            </span>
            <span className="font-display">{name}</span>
          </Link>
        );
      },
    }),
    columnHelper.accessor('type', {
      header: () => (
        <SortHeader label="Type" field="type" sort={sort} order={order} onSort={onSort} />
      ),
    }),
    columnHelper.accessor('email', {
      header: () => (
        <SortHeader label="Email" field="email" sort={sort} order={order} onSort={onSort} />
      ),
    }),
    columnHelper.accessor('phone', {
      header: 'Phone',
      cell: (info) => info.getValue() ?? '—',
    }),
    columnHelper.accessor('status', {
      header: () => (
        <SortHeader label="Status" field="status" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: (info) =>
        canWrite ? (
          <button
            type="button"
            className="text-sm text-opsflow-sidebar-accent hover:underline"
            onClick={() => onEdit(info.row.original)}
          >
            Edit
          </button>
        ) : null,
    }),
  ];

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
  });

  return (
    <DataTableShell footer={footer}>
      <table className={dataTableClassName}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} className={dataTableHeadClassName}>
                  {flexRender(header.column.columnDef.header, header.getContext())}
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
