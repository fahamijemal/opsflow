'use client';

import React from 'react';
import type { PropertyDto } from '@opsflow/shared';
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

const columnHelper = createColumnHelper<PropertyDto>();

export type PropertySortField =
  | 'name'
  | 'type'
  | 'status'
  | 'size'
  | 'updatedAt'
  | 'createdAt';

type Props = {
  rows: PropertyDto[];
  canWrite: boolean;
  canDelete: boolean;
  sort: PropertySortField;
  order: 'asc' | 'desc';
  onSort: (field: PropertySortField) => void;
  onEdit: (row: PropertyDto) => void;
  onArchive: (row: PropertyDto) => void;
  archivingId: string | null;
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
  field: PropertySortField;
  sort: PropertySortField;
  order: 'asc' | 'desc';
  onSort: (field: PropertySortField) => void;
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

export function PropertiesTable({
  rows,
  canWrite,
  canDelete,
  sort,
  order,
  onSort,
  onEdit,
  onArchive,
  archivingId,
  footer,
}: Props) {
  const columns = [
    columnHelper.accessor('name', {
      header: () => (
        <SortHeader label="Name" field="name" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => (
        <Link
          href={`/properties/${info.row.original.id}`}
          className="font-medium text-opsflow-text-primary hover:text-opsflow-sidebar-accent"
        >
          {info.getValue()}
        </Link>
      ),
    }),
    columnHelper.accessor('address', { header: 'Address' }),
    columnHelper.accessor('type', {
      header: () => (
        <SortHeader label="Type" field="type" sort={sort} order={order} onSort={onSort} />
      ),
    }),
    columnHelper.accessor('status', {
      header: () => (
        <SortHeader
          label="Status"
          field="status"
          sort={sort}
          order={order}
          onSort={onSort}
        />
      ),
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: (info) => {
        const row = info.row.original;
        return (
          <span className="inline-flex gap-2">
            {canWrite ? (
              <button
                type="button"
                className="text-sm text-opsflow-sidebar-accent hover:underline"
                onClick={() => onEdit(row)}
              >
                Edit
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                disabled={archivingId === row.id}
                className="text-sm text-opsflow-danger hover:underline disabled:opacity-50"
                onClick={() => onArchive(row)}
              >
                {archivingId === row.id ? 'Archiving…' : 'Archive'}
              </button>
            ) : null}
          </span>
        );
      },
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
