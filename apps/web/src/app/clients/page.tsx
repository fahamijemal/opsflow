'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  ClientStatus,
  ClientType,
} from '@opsflow/shared';
import { API_PATHS, CLIENT_STATUSES, CLIENT_TYPES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import {
  ClientsTable,
  type ClientSortField,
} from './clients-table';

type FormState = {
  name: string;
  type: ClientType;
  email: string;
  phone: string;
  status: ClientStatus;
};

const emptyForm: FormState = {
  name: '',
  type: 'organization',
  email: '',
  phone: '',
  status: 'Lead',
};

export default function ClientsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [sort, setSort] = useState<ClientSortField>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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
    meQuery.data?.permissions.includes('clients:write') ?? false;
  const canRead =
    meQuery.data?.permissions.includes('clients:read') ?? false;

  const listQuery = useQuery({
    queryKey: [
      'clients',
      { page, pageSize, q: appliedQ, status: appliedStatus, sort, order },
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
      return apiFetchPaginated<ClientDto>(
        `${API_PATHS.clients}?${params.toString()}`,
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: form.name.trim(),
        type: form.type,
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        status: form.status,
      };
      if (editingId) {
        return apiFetch<ClientDto>(API_PATHS.client(editingId), {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch<ClientDto>(API_PATHS.clients, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      setForm(emptyForm);
      setEditingId(null);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err: unknown) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save client');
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
  }

  function onSort(field: ClientSortField) {
    setPage(1);
    if (sort === field) {
      setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSort(field);
    setOrder(
      field === 'name' || field === 'email' || field === 'type' || field === 'status'
        ? 'asc'
        : 'desc',
    );
  }

  function onEdit(row: ClientDto) {
    setEditingId(row.id);
    setForm({
      name: row.name,
      type: row.type,
      email: row.email,
      phone: row.phone ?? '',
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
        <h1>Clients</h1>
        <p role="alert">You do not have permission to view clients.</p>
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
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>Clients</h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {canWrite ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
            {editingId ? 'Edit client' : 'New client'}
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
              Type
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, type: e.target.value as ClientType }))
                }
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                {CLIENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Email
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Phone
              <input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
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
                    status: e.target.value as ClientStatus,
                  }))
                }
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                {CLIENT_STATUSES.map((s) => (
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
                    : 'Create client'}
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
            Search name or email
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
              {CLIENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" style={{ cursor: 'pointer' }}>
            Apply
          </button>
        </form>

        {listQuery.isLoading ? <p>Loading clients…</p> : null}
        {listQuery.isError ? (
          <p role="alert">Failed to load clients.</p>
        ) : rows.length === 0 && !listQuery.isLoading ? (
          <p>No clients match.</p>
        ) : !listQuery.isLoading ? (
          <ClientsTable
            rows={rows}
            canWrite={canWrite}
            sort={sort}
            order={order}
            onSort={onSort}
            onEdit={onEdit}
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
