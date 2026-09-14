'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  ClientStatus,
  ClientType,
} from '@opsflow/shared';
import { API_PATHS, CLIENT_STATUSES, CLIENT_TYPES } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { FilterBar } from '@/components/ui/FilterBar';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationFooter } from '@/components/ui/TablePagination';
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
  address: string;
  city: string;
  country: string;
  companyName: string;
  jobTitle: string;
  notes: string;
  website: string;
  assignedManagerUserId: string;
};

const emptyForm: FormState = {
  name: '',
  type: 'organization',
  email: '',
  phone: '',
  status: 'Lead',
  address: '',
  city: '',
  country: '',
  companyName: '',
  jobTitle: '',
  notes: '',
  website: '',
  assignedManagerUserId: '',
};

export default function ClientsPage() {
  const queryClient = useQueryClient();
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
  const [showForm, setShowForm] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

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
        address: form.address.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        companyName: form.companyName.trim() || null,
        jobTitle: form.jobTitle.trim() || null,
        notes: form.notes.trim() || null,
        website: form.website.trim() || null,
        assignedManagerUserId: form.assignedManagerUserId.trim() || null,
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
      setShowForm(false);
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
      address: row.address ?? '',
      city: row.city ?? '',
      country: row.country ?? '',
      companyName: row.companyName ?? '',
      jobTitle: row.jobTitle ?? '',
      notes: row.notes ?? '',
      website: row.website ?? '',
      assignedManagerUserId: row.assignedManagerUserId ?? '',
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
        <PageHeader title="Clients" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view clients.
        </p>
      </div>
    );
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle="Manage and review your complete client portfolio."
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
              + Add client
            </button>
          ) : null
        }
      />

      {showForm && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">
            {editingId ? 'Edit client' : 'New client'}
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
              Type
              <select
                className="opsflow-input"
                value={form.type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, type: e.target.value as ClientType }))
                }
              >
                {CLIENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Email
              <input
                className="opsflow-input"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Phone
              <input
                className="opsflow-input"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Company name
              <input
                className="opsflow-input"
                value={form.companyName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, companyName: e.target.value }))
                }
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Job title
              <input
                className="opsflow-input"
                value={form.jobTitle}
                onChange={(e) =>
                  setForm((f) => ({ ...f, jobTitle: e.target.value }))
                }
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
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                City
                <input
                  className="opsflow-input"
                  value={form.city}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, city: e.target.value }))
                  }
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Country
                <input
                  className="opsflow-input"
                  value={form.country}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, country: e.target.value }))
                  }
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-medium">
              Website
              <input
                className="opsflow-input"
                value={form.website}
                onChange={(e) =>
                  setForm((f) => ({ ...f, website: e.target.value }))
                }
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Assigned manager user ID
              <input
                className="opsflow-input"
                value={form.assignedManagerUserId}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    assignedManagerUserId: e.target.value,
                  }))
                }
                placeholder="UUID (optional)"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Staff notes
              <textarea
                className="opsflow-input min-h-[80px]"
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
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
                    status: e.target.value as ClientStatus,
                  }))
                }
              >
                {CLIENT_STATUSES.map((s) => (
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
                    : 'Create client'}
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
              placeholder="Search clients…"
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
              {CLIENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="opsflow-btn-primary">
            Apply
          </button>
        </FilterBar>
      </form>

      {listQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading clients…</p>
      ) : null}
      {listQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load clients.
        </p>
      ) : null}
      {!listQuery.isLoading && !listQuery.isError && rows.length === 0 ? (
        <p className="text-opsflow-text-secondary">No clients match.</p>
      ) : null}
      {!listQuery.isLoading && rows.length > 0 ? (
        <ClientsTable
          rows={rows}
          canWrite={canWrite}
          sort={sort}
          order={order}
          onSort={onSort}
          onEdit={onEdit}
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
