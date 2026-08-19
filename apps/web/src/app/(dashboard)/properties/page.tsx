'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, PropertyDto, PropertyStatus } from '@opsflow/shared';
import { API_PATHS, PROPERTY_STATUSES } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { FilterBar } from '@/components/ui/FilterBar';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationFooter } from '@/components/ui/TablePagination';
import {
  PropertiesTable,
  type PropertySortField,
} from './properties-table';

type FormState = {
  name: string;
  address: string;
  type: string;
  size: string;
  status: PropertyStatus;
};

const emptyForm: FormState = {
  name: '',
  address: '',
  type: '',
  size: '',
  status: 'Available',
};

export default function PropertiesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [appliedType, setAppliedType] = useState('');
  const [sort, setSort] = useState<PropertySortField>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canWrite =
    meQuery.data?.permissions.includes('properties:write') ?? false;
  const canRead =
    meQuery.data?.permissions.includes('properties:read') ?? false;
  const canDelete =
    meQuery.data?.permissions.includes('properties:delete') ?? false;

  const listQuery = useQuery({
    queryKey: [
      'properties',
      {
        page,
        pageSize,
        q: appliedQ,
        status: appliedStatus,
        type: appliedType,
        sort,
        order,
      },
    ],
    enabled: canRead,
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sort,
        order,
      });
      if (appliedQ) params.set('q', appliedQ);
      if (appliedStatus) params.set('status', appliedStatus);
      if (appliedType) params.set('type', appliedType);
      return apiFetchPaginated<PropertyDto>(
        `${API_PATHS.properties}?${params.toString()}`,
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const size = Number(form.size);
      if (!Number.isFinite(size) || size <= 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'size must be greater than 0');
      }
      const body = {
        name: form.name.trim(),
        address: form.address.trim(),
        type: form.type.trim(),
        size,
        status: form.status,
      };
      if (editingId) {
        return apiFetch<PropertyDto>(API_PATHS.property(editingId), {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch<PropertyDto>(API_PATHS.properties, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      setForm(emptyForm);
      setEditingId(null);
      setFormError(null);
      setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to save property');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<PropertyDto>(API_PATHS.property(id), { method: 'DELETE' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    saveMutation.mutate();
  }

  function onFilter(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedQ(q.trim());
    setAppliedStatus(status);
    setAppliedType(type.trim());
  }

  function onClearFilters() {
    setQ('');
    setStatus('');
    setType('');
    setAppliedQ('');
    setAppliedStatus('');
    setAppliedType('');
    setPage(1);
  }

  function onSort(field: PropertySortField) {
    setPage(1);
    if (sort === field) {
      setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSort(field);
    setOrder(field === 'name' || field === 'type' || field === 'status' ? 'asc' : 'desc');
  }

  function onEdit(row: PropertyDto) {
    setEditingId(row.id);
    setForm({
      name: row.name,
      address: row.address,
      type: row.type,
      size: String(row.size),
      status: row.status,
    });
    setFormError(null);
    setShowForm(true);
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Properties" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view properties.
        </p>
      </div>
    );
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <div>
      <PageHeader
        title="Properties"
        actions={
          canWrite ? (
            <button
              type="button"
              className="opsflow-btn-gold"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
                setFormError(null);
                setShowForm(true);
              }}
            >
              + Add property
            </button>
          ) : null
        }
      />

      {showForm && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">
            {editingId ? 'Edit property' : 'New property'}
          </h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <label className="grid gap-1 text-sm font-medium">
              Name
              <input
                className="opsflow-input"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Address
              <input
                className="opsflow-input"
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Type
              <input
                className="opsflow-input"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Size
              <input
                className="opsflow-input"
                type="number"
                min="0.01"
                step="any"
                value={form.size}
                onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Status
              <select
                className="opsflow-input"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as PropertyStatus,
                  }))
                }
              >
                {PROPERTY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            {formError ? (
              <p role="alert" className="m-0 text-sm text-opsflow-danger">
                {formError}
              </p>
            ) : null}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="opsflow-btn-primary"
              >
                {saveMutation.isPending
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Create property'}
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <form onSubmit={onFilter}>
        <FilterBar>
          <label className="grid min-w-[200px] flex-1 gap-1 text-xs font-medium text-opsflow-text-secondary">
            Search
            <input
              className="opsflow-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search properties…"
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
            Status
            <select
              className="opsflow-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All</option>
              {PROPERTY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
            Type
            <input
              className="opsflow-input"
              value={type}
              onChange={(e) => setType(e.target.value)}
              placeholder="Type"
            />
          </label>
          <button type="submit" className="opsflow-btn-primary">
            Apply
          </button>
          <button
            type="button"
            onClick={onClearFilters}
            className="text-sm text-opsflow-text-secondary hover:underline"
          >
            Clear
          </button>
        </FilterBar>
      </form>

      {listQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading properties…</p>
      ) : null}
      {listQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load properties.
        </p>
      ) : null}
      {!listQuery.isLoading && !listQuery.isError && rows.length === 0 ? (
        <p className="text-opsflow-text-secondary">
          No properties match these filters.
        </p>
      ) : null}
      {!listQuery.isLoading && rows.length > 0 ? (
        <PropertiesTable
          rows={rows}
          canWrite={canWrite}
          canDelete={canDelete}
          sort={sort}
          order={order}
          onSort={onSort}
          onEdit={onEdit}
          onArchive={(row) => archiveMutation.mutate(row.id)}
          archivingId={
            archiveMutation.isPending ? archiveMutation.variables ?? null : null
          }
          footer={
            meta ? (
              <TablePaginationFooter
                page={page}
                pageSize={pageSize}
                total={meta.total}
                rowCount={rows.length}
                onPageChange={setPage}
              />
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
