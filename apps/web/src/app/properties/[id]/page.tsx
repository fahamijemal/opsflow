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
import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';

export default function PropertyDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('Medium');
  const [formError, setFormError] = useState<string | null>(null);
  const [clientId, setClientId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [occNotes, setOccNotes] = useState('');
  const [occError, setOccError] = useState<string | null>(null);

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
    enabled: canWrite && canReadClients,
    queryFn: () =>
      apiFetchPaginated<ClientDto>(`${API_PATHS.clients}?page=1&pageSize=100`),
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { linkedEntityType: 'Property', linkedEntityId: id }],
    enabled: canReadDocuments && !!id,
    queryFn: () => {
      const params = new URLSearchParams({
        page: '1',
        pageSize: '50',
        linkedEntityType: 'Property',
        linkedEntityId: id,
      });
      return apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?${params.toString()}`,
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

  function onCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate();
  }

  function onCreateOcc(e: FormEvent) {
    e.preventDefault();
    setOccError(null);
    createOccMutation.mutate();
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p role="alert">You do not have permission to view this property.</p>
        <Link href="/properties">Back</Link>
      </main>
    );
  }

  const property = propertyQuery.data;
  const requests = property?.maintenanceRequests ?? [];
  const occupancy = property?.occupancyRecords ?? [];
  const clients = clientsQuery.data?.data ?? [];
  const linkedDocs = documentsQuery.data?.data ?? [];

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
      <p>
        <Link href="/properties">← Properties</Link>
      </p>
      {propertyQuery.isLoading ? <p>Loading property…</p> : null}
      {propertyQuery.isError ? (
        <p role="alert">Failed to load property.</p>
      ) : null}
      {property ? (
        <>
          <h1 style={{ fontSize: '1.75rem', margin: '0.75rem 0 0.25rem' }}>
            {property.name}
          </h1>
          <p style={{ marginBottom: '0.25rem' }}>{property.address}</p>
          <p style={{ opacity: 0.8, marginBottom: '1.5rem' }}>
            {property.type} · size {property.size} ·{' '}
            <strong>{property.status}</strong>
            {property.statusBeforeMaintenance
              ? ` (was ${property.statusBeforeMaintenance})`
              : ''}
          </p>

          {canWrite && !property.archivedAt ? (
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>New occupancy</h2>
              <form
                onSubmit={onCreateOcc}
                style={{ display: 'grid', gap: '0.75rem', maxWidth: 480 }}
              >
                <label>
                  Client
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    required
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  >
                    <option value="">Select client…</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Start date
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  />
                </label>
                <label>
                  Notes
                  <input
                    value={occNotes}
                    onChange={(e) => setOccNotes(e.target.value)}
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  />
                </label>
                {occError ? (
                  <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
                    {occError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={createOccMutation.isPending}
                  style={{ width: 'fit-content', cursor: 'pointer' }}
                >
                  {createOccMutation.isPending ? 'Saving…' : 'Start occupancy'}
                </button>
              </form>
            </section>
          ) : null}

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.2rem' }}>Occupancy history</h2>
            {occupancy.length === 0 ? (
              <p>No occupancy records yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {occupancy.map((row) => (
                  <li
                    key={row.id}
                    style={{
                      borderBottom: '1px solid #eee',
                      padding: '0.85rem 0',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {canReadClients ? (
                        <Link href={`/clients/${row.clientId}`}>
                          {row.clientName}
                        </Link>
                      ) : (
                        row.clientName
                      )}{' '}
                      · {row.clientEmail}
                    </div>
                    <div style={{ opacity: 0.8, marginTop: 4 }}>
                      {row.startDate}
                      {row.endDate ? ` → ${row.endDate}` : ' → present'}
                      {row.notes ? ` · ${row.notes}` : ''}
                    </div>
                    {canWrite && !row.endDate ? (
                      <button
                        type="button"
                        style={{ marginTop: 8, cursor: 'pointer' }}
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

          {canCreateMaint && !property.archivedAt ? (
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>New maintenance request</h2>
              <form
                onSubmit={onCreate}
                style={{ display: 'grid', gap: '0.75rem', maxWidth: 480 }}
              >
                <label>
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={3}
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  />
                </label>
                <label>
                  Priority
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as MaintenancePriority)
                    }
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  >
                    {MAINTENANCE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                {formError ? (
                  <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
                    {formError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  style={{ width: 'fit-content', cursor: 'pointer' }}
                >
                  {createMutation.isPending ? 'Creating…' : 'Create request'}
                </button>
              </form>
            </section>
          ) : null}

          {canReadDocuments ? (
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>Linked documents</h2>
              {documentsQuery.isLoading ? <p>Loading documents…</p> : null}
              {documentsQuery.isError ? (
                <p role="alert">Failed to load documents.</p>
              ) : null}
              {!documentsQuery.isLoading && linkedDocs.length === 0 ? (
                <p>No documents linked to this property.</p>
              ) : null}
              {linkedDocs.length > 0 ? (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {linkedDocs.map((doc) => (
                    <li
                      key={doc.id}
                      style={{
                        borderBottom: '1px solid #eee',
                        padding: '0.85rem 0',
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>
                        <Link href={`/documents/${doc.id}`}>{doc.title}</Link>
                      </div>
                      <div style={{ opacity: 0.8, marginTop: 4 }}>
                        {doc.category} · v{doc.version}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          <section>
            <h2 style={{ fontSize: '1.2rem' }}>Maintenance requests</h2>
            {requests.length === 0 ? (
              <p>No maintenance requests yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {requests.map((req) => (
                  <li
                    key={req.id}
                    style={{
                      borderBottom: '1px solid #eee',
                      padding: '0.85rem 0',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>{req.description}</div>
                    <div style={{ opacity: 0.8, marginTop: 4 }}>
                      {req.status} · {req.priority} ·{' '}
                      {new Date(req.createdAt).toLocaleString()}
                      {req.resolvedAt
                        ? ` · resolved ${new Date(req.resolvedAt).toLocaleString()}`
                        : ''}
                    </div>
                    {canWrite ? (
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.5rem',
                          marginTop: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <select
                          value={req.status}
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

          <CommentThread
            entityType="Property"
            entityId={id}
            canRead={canReadComments}
            canWrite={canWriteComments}
            enabled={!!propertyQuery.data}
            currentUserId={meQuery.data?.id}
          />
        </>
      ) : null}
    </main>
  );
}
