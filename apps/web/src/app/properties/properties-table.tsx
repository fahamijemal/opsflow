'use client';

import React from 'react';
import type { PropertyDto } from '@opsflow/shared';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';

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
      style={{
        background: 'none',
        border: 'none',
        padding: 0,
        cursor: 'pointer',
        fontWeight: 600,
      }}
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
}: Props) {
  const columns = [
    columnHelper.accessor('name', {
      header: () => (
        <SortHeader label="Name" field="name" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => (
        <a href={`/properties/${info.row.original.id}`}>{info.getValue()}</a>
      ),
    }),
    columnHelper.accessor('address', { header: 'Address' }),
    columnHelper.accessor('type', {
      header: () => (
        <SortHeader label="Type" field="type" sort={sort} order={order} onSort={onSort} />
      ),
    }),
    columnHelper.accessor('size', {
      header: () => (
        <SortHeader label="Size" field="size" sort={sort} order={order} onSort={onSort} />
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
    }),
    columnHelper.accessor('updatedAt', {
      header: () => (
        <SortHeader
          label="Updated"
          field="updatedAt"
          sort={sort}
          order={order}
          onSort={onSort}
        />
      ),
      cell: (info) => new Date(info.getValue()).toLocaleString(),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: (info) => {
        const row = info.row.original;
        return (
          <span style={{ display: 'inline-flex', gap: '0.5rem' }}>
            {canWrite ? (
              <button type="button" onClick={() => onEdit(row)}>
                Edit
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                disabled={archivingId === row.id}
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
