'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ServiceDto,
  ServiceStatus,
  ServiceCategory,
} from '@opsflow/shared';
import {
  API_PATHS,
  SERVICE_CATEGORIES,
  SERVICE_STATUSES,
  isServiceStatus,
} from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { FilterBar } from '@/components/ui/FilterBar';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

type FormState = {
  name: string;
  description: string;
  category: ServiceCategory;
  status: ServiceStatus;
  estimatedDurationDays: string;
};

const emptyForm: FormState = {
  name: '',
  description: '',
  category: 'Software Development',
  status: 'Draft',
  estimatedDurationDays: '',
};

function serviceToForm(svc: ServiceDto): FormState {
  return {
    name: svc.name,
    description: svc.description ?? '',
    category: (SERVICE_CATEGORIES as readonly string[]).includes(svc.category)
      ? (svc.category as ServiceCategory)
      : 'Software Development',
    status: isServiceStatus(svc.status) ? svc.status : 'Draft',
    estimatedDurationDays: svc.estimatedDurationDays
      ? String(svc.estimatedDurationDays)
      : '',
  };
}

/** DS-SERVICE-CATALOG (admin manage mode) — service-001 */
export default function ServicesPage() {
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canWrite =
    meQuery.data?.permissions.includes('services:write') ?? false;
  const canRead =
    meQuery.data?.permissions.includes('services:read') ?? false;

  const listQuery = useQuery({
    queryKey: ['services', { q: appliedQ, status: appliedStatus }],
    enabled: canRead,
    queryFn: () => {
      const params = new URLSearchParams();
      if (appliedQ) params.set('q', appliedQ);
      if (appliedStatus) params.set('status', appliedStatus);
      const qs = params.toString();
      return apiFetch<{ data: ServiceDto[] }>(
        `${API_PATHS.services}${qs ? `?${qs}` : ''}`,
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category,
        status: form.status,
        estimatedDurationDays: form.estimatedDurationDays
          ? Number(form.estimatedDurationDays)
          : null,
      };
      if (editingId) {
        return apiFetch<ServiceDto>(API_PATHS.service(editingId), {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch<ServiceDto>(API_PATHS.services, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      setForm(emptyForm);
      setEditingId(null);
      setFormError(null);
      setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['services'] });
    },
    onError: (err: unknown) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save service',
      );
    },
  });

  function onFilter(e: FormEvent) {
    e.preventDefault();
    setAppliedQ(q.trim());
    setAppliedStatus(filterStatus);
  }

  function onEdit(svc: ServiceDto) {
    setEditingId(svc.id);
    setForm(serviceToForm(svc));
    setFormError(null);
    setShowForm(true);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    saveMutation.mutate();
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Services" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view services.
        </p>
      </div>
    );
  }

  const rows = listQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Services"
        subtitle="Manage the firm's service catalog."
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
              + Add service
            </button>
          ) : null
        }
      />

      {showForm && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">
            {editingId ? 'Edit service' : 'New service'}
          </h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <label className="grid gap-1 text-sm font-medium">
              Name *
              <input
                className="opsflow-input"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
                maxLength={200}
              />
            </label>

            <label className="grid gap-1 text-sm font-medium">
              Description
              <textarea
                className="opsflow-input"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </label>

            <label className="grid gap-1 text-sm font-medium">
              Category *
              <select
                className="opsflow-input"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    category: e.target.value as ServiceCategory,
                  }))
                }
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-sm font-medium">
              Status
              <select
                className="opsflow-input"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as ServiceStatus,
                  }))
                }
              >
                {SERVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-sm font-medium">
              Estimated duration (days)
              <input
                className="opsflow-input"
                type="number"
                min={1}
                value={form.estimatedDurationDays}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    estimatedDurationDays: e.target.value,
                  }))
                }
              />
            </label>

            {formError ? (
              <p role="alert" className="text-sm text-opsflow-danger">
                {formError}
              </p>
            ) : null}

            <div className="flex gap-2">
              <button
                type="submit"
                className="opsflow-btn-gold"
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                className="opsflow-btn-outline"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <FilterBar>
        <form
          onSubmit={onFilter}
          className="flex flex-wrap items-end gap-3 w-full"
        >
          <label className="grid gap-1 text-xs font-medium">
            Search
            <input
              className="opsflow-input w-48"
              placeholder="Service name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <label className="grid gap-1 text-xs font-medium">
            Status
            <select
              className="opsflow-input"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {SERVICE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <button type="submit" className="opsflow-btn-outline self-end">
            Apply
          </button>
          <button
            type="button"
            className="opsflow-btn-outline self-end"
            onClick={() => {
              setQ('');
              setFilterStatus('');
              setAppliedQ('');
              setAppliedStatus('');
            }}
          >
            Clear
          </button>
        </form>
      </FilterBar>

      <div className="opsflow-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b bg-opsflow-surface text-left text-opsflow-text-secondary">
            <tr>
              <th className="p-4 font-medium">Name</th>
              <th className="p-4 font-medium">Category</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Est. days</th>
              {canWrite ? <th className="p-4 font-medium">Actions</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-opsflow-border">
            {listQuery.isPending ? (
              <tr>
                <td
                  colSpan={canWrite ? 5 : 4}
                  className="p-8 text-center text-opsflow-text-secondary"
                >
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={canWrite ? 5 : 4}
                  className="p-8 text-center text-opsflow-text-secondary"
                >
                  No services found.
                </td>
              </tr>
            ) : (
              rows.map((svc) => (
                <tr key={svc.id} className="hover:bg-opsflow-surface/50">
                  <td className="p-4 font-medium text-opsflow-text-primary">
                    {svc.name}
                  </td>
                  <td className="p-4 text-opsflow-text-secondary">
                    {svc.category}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={svc.status} />
                  </td>
                  <td className="p-4 text-opsflow-text-secondary">
                    {svc.estimatedDurationDays ?? '—'}
                  </td>
                  {canWrite ? (
                    <td className="p-4">
                      <button
                        type="button"
                        className="opsflow-btn-outline text-xs"
                        onClick={() => onEdit(svc)}
                      >
                        Edit
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
