'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  DocumentDto,
  MaintenancePriority,
  MaintenanceRequestDto,
  MaintenanceStatus,
  OccupancyRecordDto,
  PropertyDto,
} from '@opsflow/shared';
import {
  API_PATHS,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
} from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { documentsUploadHref } from '@/app/(dashboard)/documents/document-link';

export default function PropertyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const queryClient = useQueryClient();
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('Medium');
  const [formError, setFormError] = useState<string | null>(null);
  const [clientId, setClientId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [occNotes, setOccNotes] = useState('');
  const [occError, setOccError] = useState<string | null>(null);
  const [showOccForm, setShowOccForm] = useState(false);
  const [showMaintForm, setShowMaintForm] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('properties:read') ?? false;
  const canCreateMaint =
    meQuery.data?.permissions.includes('properties:maintenance:write') ?? false;
  const canWrite =
    meQuery.data?.permissions.includes('properties:write') ?? false;
  const canReadClients =
    meQuery.data?.permissions.includes('clients:read') ?? false;
  const canReadDocuments =
    meQuery.data?.permissions.includes('documents:read') ?? false;
  const canWriteDocuments =
    meQuery.data?.permissions.includes('documents:write') ?? false;
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;

  const propertyQuery = useQuery({
    queryKey: ['properties', id],
    enabled: canRead && !!id,
    queryFn: () => apiFetch<PropertyDto>(API_PATHS.property(id)),
  });

  const clientsQuery = useQuery({
    queryKey: ['clients', { page: 1, pageSize: 100 }],
    enabled: canWrite && canReadClients && showOccForm,
    queryFn: () =>
      apiFetchPaginated<ClientDto>(`${API_PATHS.clients}?page=1&pageSize=100`),
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { linkedEntityType: 'Property', linkedEntityId: id }],
    enabled: canReadDocuments && !!id,
    queryFn: () => {
      const q = new URLSearchParams({
        page: '1',
        pageSize: '50',
        linkedEntityType: 'Property',
        linkedEntityId: id,
      });
      return apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?${q.toString()}`,
      );
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<MaintenanceRequestDto>(API_PATHS.propertyMaintenance(id), {
        method: 'POST',
        body: JSON.stringify({ description, priority }),
      }),
    onSuccess: async () => {
      setDescription('');
      setPriority('Medium');
      setFormError(null);
      setShowMaintForm(false);
      await queryClient.invalidateQueries({ queryKey: ['properties', id] });
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
    onError: (err: unknown) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to create');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      requestId: string;
      status?: MaintenanceStatus;
      priority?: MaintenancePriority;
    }) =>
      apiFetch<MaintenanceRequestDto>(API_PATHS.maintenance(input.requestId), {
        method: 'PATCH',
        body: JSON.stringify({
          status: input.status,
          priority: input.priority,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['properties', id] });
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
  });

  const createOccMutation = useMutation({
    mutationFn: () =>
      apiFetch<OccupancyRecordDto>(API_PATHS.propertyOccupancy(id), {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          startDate,
          notes: occNotes.trim() || null,
        }),
      }),
    onSuccess: async () => {
      setClientId('');
      setStartDate('');
      setOccNotes('');
      setOccError(null);
      setShowOccForm(false);
      await queryClient.invalidateQueries({ queryKey: ['properties', id] });
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
    onError: (err: unknown) => {
      setOccError(err instanceof ApiError ? err.message : 'Failed to add occupancy');
    },
  });

  const endOccMutation = useMutation({
    mutationFn: (occupancyId: string) => {
      const today = new Date().toISOString().slice(0, 10);
      return apiFetch<OccupancyRecordDto>(API_PATHS.occupancy(occupancyId), {
        method: 'PATCH',
        body: JSON.stringify({ endDate: today }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['properties', id] });
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Property" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view this property.
        </p>
        <Link
          href="/properties"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back
        </Link>
      </div>
    );
  }

  const property = propertyQuery.data;
  const requests = property?.maintenanceRequests ?? [];
  const occupancy = property?.occupancyRecords ?? [];
  const clients = clientsQuery.data?.data ?? [];
  const linkedDocs = documentsQuery.data?.data ?? [];

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Properties', href: '/properties' },
          { label: property?.name ?? 'Detail' },
        ]}
      />

      {propertyQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading property…</p>
      ) : null}
      {propertyQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load property.
        </p>
      ) : null}

      {property ? (
        <>
          <PageHeader
            title={property.name}
            subtitle={`${property.address} | ${property.type}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={property.status} />
                {canWrite && !property.archivedAt ? (
                  <button
                    type="button"
                    className="opsflow-btn-gold"
                    onClick={() => setShowOccForm(true)}
                  >
                    + Occupancy
                  </button>
                ) : null}
                {canCreateMaint && !property.archivedAt ? (
                  <button
                    type="button"
                    className="opsflow-btn-primary"
                    onClick={() => setShowMaintForm(true)}
                  >
                    + Maintenance
                  </button>
                ) : null}
              </div>
            }
          />

          <p className="mb-6 text-sm text-opsflow-text-secondary">
            Size {property.size}
            {property.statusBeforeMaintenance
              ? ` · was ${property.statusBeforeMaintenance}`
              : ''}
          </p>

          {showOccForm && canWrite && !property.archivedAt ? (
            <section className="opsflow-card mb-6">
              <h2 className="mb-4 text-base font-semibold">New occupancy</h2>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  setOccError(null);
                  createOccMutation.mutate();
                }}
                className="grid max-w-xl gap-3"
              >
                <label className="grid gap-1 text-sm font-medium">
                  Client
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    required
                    className="opsflow-input"
                  >
                    <option value="">Select client…</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Start date
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    className="opsflow-input"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Notes
                  <input
                    value={occNotes}
                    onChange={(e) => setOccNotes(e.target.value)}
                    className="opsflow-input"
                  />
                </label>
                {occError ? (
                  <p role="alert" className="m-0 text-sm text-opsflow-danger">
                    {occError}
                  </p>
                ) : null}
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={createOccMutation.isPending}
                    className="opsflow-btn-primary"
                  >
                    {createOccMutation.isPending ? 'Saving…' : 'Start occupancy'}
                  </button>
                  <button
                    type="button"
                    className="text-sm text-opsflow-text-secondary hover:underline"
                    onClick={() => setShowOccForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          <section className="opsflow-card mb-6">
            <h2 className="mb-4 text-base font-semibold">Linked clients</h2>
            {occupancy.length === 0 ? (
              <p className="text-sm text-opsflow-text-muted">
                No occupancy records yet.
              </p>
            ) : (
              <ul className="m-0 list-none space-y-0 p-0">
                {occupancy.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-start justify-between gap-3 border-b border-opsflow-border py-3 last:border-0"
                  >
                    <div>
                      <div className="font-medium">
                        {canReadClients ? (
                          <Link
                            href={`/clients/${row.clientId}`}
                            className="hover:text-opsflow-sidebar-accent"
                          >
                            {row.clientName}
                          </Link>
                        ) : (
                          row.clientName
                        )}
                      </div>
                      <div className="mt-1 text-sm text-opsflow-text-secondary">
                        {row.clientEmail} · {row.startDate}
                        {row.endDate ? ` → ${row.endDate}` : ' → present'}
                        {row.notes ? ` · ${row.notes}` : ''}
                      </div>
                    </div>
                    {canWrite && !row.endDate ? (
                      <button
                        type="button"
                        className="text-sm text-opsflow-danger hover:underline disabled:opacity-50"
                        disabled={endOccMutation.isPending}
                        onClick={() => endOccMutation.mutate(row.id)}
                      >
                        End occupancy
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {showMaintForm && canCreateMaint && !property.archivedAt ? (
            <section className="opsflow-card mb-6">
              <h2 className="mb-4 text-base font-semibold">
                New maintenance request
              </h2>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  setFormError(null);
                  createMutation.mutate();
                }}
                className="grid max-w-xl gap-3"
              >
                <label className="grid gap-1 text-sm font-medium">
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={3}
                    className="opsflow-input"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Priority
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as MaintenancePriority)
                    }
                    className="opsflow-input"
                  >
                    {MAINTENANCE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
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
                    disabled={createMutation.isPending}
                    className="opsflow-btn-primary"
                  >
                    {createMutation.isPending ? 'Creating…' : 'Create request'}
                  </button>
                  <button
                    type="button"
                    className="text-sm text-opsflow-text-secondary hover:underline"
                    onClick={() => setShowMaintForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          <section className="opsflow-card mb-6">
            <h2 className="mb-4 text-base font-semibold">Maintenance requests</h2>
            {requests.length === 0 ? (
              <p className="text-sm text-opsflow-text-muted">
                No maintenance requests yet.
              </p>
            ) : (
              <ul className="m-0 list-none space-y-0 p-0">
                {requests.map((req) => (
                  <li
                    key={req.id}
                    className="border-b border-opsflow-border py-3 last:border-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{req.description}</span>
                      <StatusBadge status={req.status} />
                    </div>
                    <div className="mt-1 text-sm text-opsflow-text-secondary">
                      {req.priority} ·{' '}
                      {new Date(req.createdAt).toLocaleString()}
                      {req.resolvedAt
                        ? ` · resolved ${new Date(req.resolvedAt).toLocaleString()}`
                        : ''}
                    </div>
                    {canWrite ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <select
                          value={req.status}
                          className="opsflow-input w-auto py-1.5"
                          onChange={(e) =>
                            updateMutation.mutate({
                              requestId: req.id,
                              status: e.target.value as MaintenanceStatus,
                            })
                          }
                        >
                          {MAINTENANCE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <select
                          value={req.priority}
                          className="opsflow-input w-auto py-1.5"
                          onChange={(e) =>
                            updateMutation.mutate({
                              requestId: req.id,
                              priority: e.target.value as MaintenancePriority,
                            })
                          }
                        >
                          {MAINTENANCE_PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canReadDocuments ? (
            <section className="opsflow-card mb-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="m-0 text-base font-semibold">Linked documents</h2>
                {canWriteDocuments ? (
                  <Link
                    href={documentsUploadHref({
                      linkedEntityType: 'Property',
                      linkedEntityId: id,
                    })}
                    className="opsflow-btn-gold"
                  >
                    Upload
                  </Link>
                ) : null}
              </div>
              {documentsQuery.isLoading ? (
                <p className="text-sm text-opsflow-text-secondary">
                  Loading documents…
                </p>
              ) : null}
              {documentsQuery.isError ? (
                <p role="alert" className="text-sm text-opsflow-danger">
                  Failed to load documents.
                </p>
              ) : null}
              {!documentsQuery.isLoading && linkedDocs.length === 0 ? (
                <p className="text-sm text-opsflow-text-muted">
                  No documents linked to this property.
                </p>
              ) : null}
              {linkedDocs.length > 0 ? (
                <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                  {linkedDocs.map((doc) => (
                    <li
                      key={doc.id}
                      className="rounded-card border border-opsflow-border p-3"
                    >
                      <Link
                        href={`/documents/${doc.id}`}
                        className="font-medium hover:text-opsflow-sidebar-accent"
                      >
                        {doc.title}
                      </Link>
                      <div className="mt-1 text-sm text-opsflow-text-secondary">
                        {doc.category} · v{doc.version} ·{' '}
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          <section className="opsflow-card">
            <CommentThread
              entityType="Property"
              entityId={id}
              canRead={canReadComments}
              canWrite={canWriteComments}
              enabled={!!propertyQuery.data}
              currentUserId={meQuery.data?.id}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}
