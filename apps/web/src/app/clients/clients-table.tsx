'use client';

import React from 'react';
import type { ClientDto } from '@opsflow/shared';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';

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

export function ClientsTable({
  rows,
  canWrite,
  sort,
  order,
  onSort,
  onEdit,
}: Props) {
  const columns = [
    columnHelper.accessor('name', {
      header: () => (
        <SortHeader label="Name" field="name" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => (
        <a href={`/clients/${info.row.original.id}`}>{info.getValue()}</a>
      ),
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
    }),
    columnHelper.accessor('createdAt', {
      header: () => (
        <SortHeader label="Created" field="createdAt" sort={sort} order={order} onSort={onSort} />
      ),
      cell: (info) => new Date(info.getValue()).toLocaleString(),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: (info) =>
        canWrite ? (
          <button type="button" onClick={() => onEdit(info.row.original)}>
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
                {flexRender(header.column.columnDef.header, header.getContext())}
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
                style={{ borderBottom: '1px solid #eee', padding: '0.65rem 0.4rem' }}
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
