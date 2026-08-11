'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, PropertyDto, PropertyStatus } from '@opsflow/shared';
import { API_PATHS, PROPERTY_STATUSES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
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
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [appliedType, setAppliedType] = useState('');
  const [appliedCreatedFrom, setAppliedCreatedFrom] = useState('');
  const [appliedCreatedTo, setAppliedCreatedTo] = useState('');
  const [sort, setSort] = useState<PropertySortField>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  useEffect(() => {
    if (hasToken === false) {
      router.replace('/login');
    }
  }, [hasToken, router]);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: hasToken === true,
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  useEffect(() => {
    if (meQuery.isError) {
      clearAccessToken();
      router.replace('/login');
    }
  }, [meQuery.isError, router]);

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
        createdFrom: appliedCreatedFrom,
        createdTo: appliedCreatedTo,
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
      if (appliedCreatedFrom) params.set('createdFrom', appliedCreatedFrom);
      if (appliedCreatedTo) params.set('createdTo', appliedCreatedTo);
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
    setAppliedCreatedFrom(createdFrom);
    setAppliedCreatedTo(createdTo);
  }

  function onClearFilters() {
    setQ('');
    setStatus('');
    setType('');
    setCreatedFrom('');
    setCreatedTo('');
    setAppliedQ('');
    setAppliedStatus('');
    setAppliedType('');
    setAppliedCreatedFrom('');
    setAppliedCreatedTo('');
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
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 960, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 960, margin: '0 auto' }}>
        <h1>Properties</h1>
        <p role="alert">You do not have permission to view properties.</p>
        <Link href="/">Home</Link>
      </main>
    );
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 960, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
        Properties
      </h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {canWrite ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
            {editingId ? 'Edit property' : 'New property'}
          </h2>
          <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
            <label>
              Name
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Address
              <input
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Type
              <input
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Size
              <input
                type="number"
                min="0.01"
                step="any"
                value={form.size}
                onChange={(e) => setForm((f) => ({ ...f, size: e.target.value }))}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Status
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as PropertyStatus,
                  }))
                }
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                {PROPERTY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            {formError ? (
              <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
                {formError}
              </p>
            ) : null}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                style={{ padding: '0.6rem 1rem', cursor: 'pointer' }}
              >
                {saveMutation.isPending
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Create property'}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyForm);
                    setFormError(null);
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </section>
      ) : null}

      <section>
        <form
          onSubmit={onFilter}
          style={{
            display: 'flex',
            gap: '0.75rem',
            marginBottom: '1rem',
            flexWrap: 'wrap',
            alignItems: 'end',
          }}
        >
          <label>
            Search name
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            >
              <option value="">Any</option>
              {PROPERTY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Type
            <input
              value={type}
              onChange={(e) => setType(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <label>
            Created from
            <input
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <label>
            Created to
            <input
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <button type="submit" style={{ cursor: 'pointer' }}>
            Apply
          </button>
          <button type="button" onClick={onClearFilters} style={{ cursor: 'pointer' }}>
            Clear
          </button>
        </form>

        {listQuery.isLoading ? <p>Loading properties…</p> : null}
        {listQuery.isError ? (
          <p role="alert">Failed to load properties.</p>
        ) : rows.length === 0 && !listQuery.isLoading ? (
          <p>No properties match these filters.</p>
        ) : !listQuery.isLoading ? (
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
          />
        ) : null}
      </section>

      {meta && meta.total > pageSize ? (
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span>
            Page {meta.page} · {meta.total} total
          </span>
          <button
            type="button"
            disabled={page * pageSize >= meta.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </main>
  );
}
