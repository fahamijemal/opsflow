'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  ContactLogDto,
  ContactLogType,
  DocumentDto,
  ServiceRequestDto,
} from '@opsflow/shared';
import { API_PATHS, CONTACT_LOG_TYPES } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TabGroup } from '@/components/ui/TabGroup';
import { documentsUploadHref } from '@/app/(dashboard)/documents/document-link';

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const queryClient = useQueryClient();
  const [type, setType] = useState<ContactLogType>('call');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showLogForm, setShowLogForm] = useState(false);
  const [tab, setTab] = useState<'contact' | 'notes'>('contact');

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('clients:read') ?? false;
  const canLog =
    meQuery.data?.permissions.includes('clients:contact:write') ?? false;
  const canReadDocuments =
    meQuery.data?.permissions.includes('documents:read') ?? false;
  const canWriteDocuments =
    meQuery.data?.permissions.includes('documents:write') ?? false;
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;
  const canReadRequests =
    meQuery.data?.permissions.includes('service-requests:read') ?? false;

  const clientQuery = useQuery({
    queryKey: ['clients', id],
    enabled: canRead && !!id,
    queryFn: () => apiFetch<ClientDto>(API_PATHS.client(id)),
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { linkedEntityType: 'Client', linkedEntityId: id }],
    enabled: canReadDocuments && !!id,
    queryFn: () => {
      const q = new URLSearchParams({
        page: '1',
        pageSize: '50',
        linkedEntityType: 'Client',
        linkedEntityId: id,
      });
      return apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?${q.toString()}`,
      );
    },
  });

  const requestsQuery = useQuery({
    queryKey: ['service-requests', { clientId: id }],
    enabled: canReadRequests && !!id,
    queryFn: () =>
      apiFetch<{ data: ServiceRequestDto[] }>(
        `${API_PATHS.serviceRequests}?clientId=${encodeURIComponent(id)}`,
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<ContactLogDto>(API_PATHS.clientContactLog(id), {
        method: 'POST',
        body: JSON.stringify({ type, notes }),
      }),
    onSuccess: async () => {
      setNotes('');
      setType('call');
      setFormError(null);
      setShowLogForm(false);
      await queryClient.invalidateQueries({ queryKey: ['clients', id] });
    },
    onError: (err: unknown) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to add log');
    },
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Client" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view this client.
        </p>
        <Link
          href="/clients"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back
        </Link>
      </div>
    );
  }

  const client = clientQuery.data;
  const logs = client?.contactLogs ?? [];
  const occupancy = client?.occupancyRecords ?? [];
  const linkedDocs = documentsQuery.data?.data ?? [];
  const clientRequests = requestsQuery.data?.data ?? [];

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Clients', href: '/clients' },
          { label: client?.name ?? 'Detail' },
        ]}
      />

      {clientQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading client…</p>
      ) : null}
      {clientQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load client.
        </p>
      ) : null}

      {client ? (
        <>
          <PageHeader
            title={client.name}
            subtitle={`${client.type}${client.companyName ? ` · ${client.companyName}` : ''}${client.phone ? ` · ${client.phone}` : ''}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={client.status} />
                {canLog ? (
                  <button
                    type="button"
                    className="opsflow-btn-gold"
                    onClick={() => setShowLogForm(true)}
                  >
                    + Contact log
                  </button>
                ) : null}
              </div>
            }
          />

          <p className="mb-2 text-sm text-opsflow-text-secondary">
            {client.email}
            {client.phone ? ` · ${client.phone}` : ''}
            {client.jobTitle ? ` · ${client.jobTitle}` : ''}
          </p>
          <dl className="mb-6 grid gap-2 text-sm text-opsflow-text-secondary sm:grid-cols-2">
            {client.address || client.city || client.country ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-opsflow-text-muted">
                  Address
                </dt>
                <dd className="m-0">
                  {[client.address, client.city, client.country]
                    .filter(Boolean)
                    .join(', ')}
                </dd>
              </div>
            ) : null}
            {client.website ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-opsflow-text-muted">
                  Website
                </dt>
                <dd className="m-0">
                  <a
                    href={client.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-opsflow-sidebar-accent hover:underline"
                  >
                    {client.website}
                  </a>
                </dd>
              </div>
            ) : null}
            {client.assignedManagerUserId ? (
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-opsflow-text-muted">
                  Assigned manager
                </dt>
                <dd className="m-0 font-mono text-xs">
                  {client.assignedManagerUserId}
                </dd>
              </div>
            ) : null}
            {client.notes ? (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-opsflow-text-muted">
                  Staff notes
                </dt>
                <dd className="m-0 whitespace-pre-wrap">{client.notes}</dd>
              </div>
            ) : null}
          </dl>

          <section className="opsflow-card mb-6">
            <h2 className="mb-4 text-base font-semibold">Linked properties</h2>
            {occupancy.length === 0 ? (
              <p className="text-sm text-opsflow-text-muted">
                No linked properties via occupancy yet.
              </p>
            ) : (
              <ul className="m-0 list-none space-y-0 p-0">
                {occupancy.map((row) => (
                  <li
                    key={row.id}
                    className="border-b border-opsflow-border py-3 last:border-0"
                  >
                    <Link
                      href={`/properties/${row.propertyId}`}
                      className="font-medium hover:text-opsflow-sidebar-accent"
                    >
                      {row.propertyName}
                    </Link>
                    <div className="mt-1 text-sm text-opsflow-text-secondary">
                      {row.propertyAddress} · {row.propertyStatus} ·{' '}
                      {row.startDate}
                      {row.endDate ? ` → ${row.endDate}` : ' → present'}
                      {row.notes ? ` · ${row.notes}` : ''}
                    </div>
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
                      linkedEntityType: 'Client',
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
                  No documents linked to this client.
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

          {canReadRequests ? (
            <section className="opsflow-card mb-6">
              <h2 className="mb-4 text-base font-semibold">Service requests</h2>
              {requestsQuery.isLoading ? (
                <p className="text-sm text-opsflow-text-secondary">
                  Loading service requests…
                </p>
              ) : null}
              {!requestsQuery.isLoading && clientRequests.length === 0 ? (
                <p className="text-sm text-opsflow-text-muted">
                  No service requests for this client yet.
                </p>
              ) : null}
              {clientRequests.length > 0 ? (
                <ul className="m-0 list-none space-y-0 p-0">
                  {clientRequests.map((req) => (
                    <li
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-opsflow-border py-3 last:border-0"
                    >
                      <div>
                        <Link
                          href={`/service-requests/${req.id}`}
                          className="font-medium hover:text-opsflow-sidebar-accent"
                        >
                          {req.title}
                        </Link>
                        <div className="mt-1 text-sm text-opsflow-text-secondary">
                          {req.serviceName} · {req.progressPercent}%
                          {req.currentStageName
                            ? ` · ${req.currentStageName}`
                            : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={req.status} />
                        <SlaBadge slaState={req.slaState} />
                        {req.workflowInstanceId ? (
                          <Link
                            href={`/workflows/instances/${req.workflowInstanceId}`}
                            className="text-xs text-opsflow-sidebar-accent hover:underline"
                          >
                            View workflow
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          <TabGroup
            className="mb-4"
            tabs={[
              { id: 'contact', label: 'Contact Log' },
              { id: 'notes', label: 'Notes' },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as 'contact' | 'notes')}
          />

          {tab === 'contact' ? (
            <section className="opsflow-card">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="m-0 text-base font-semibold">Contact history</h2>
              </div>

              {showLogForm && canLog ? (
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    setFormError(null);
                    createMutation.mutate();
                  }}
                  className="mb-6 grid max-w-xl gap-3 border-b border-opsflow-border pb-6"
                >
                  <label className="grid gap-1 text-sm font-medium">
                    Type
                    <select
                      value={type}
                      onChange={(e) =>
                        setType(e.target.value as ContactLogType)
                      }
                      className="opsflow-input"
                    >
                      {CONTACT_LOG_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Notes
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      required
                      rows={3}
                      className="opsflow-input"
                    />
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
                      {createMutation.isPending ? 'Saving…' : 'Add entry'}
                    </button>
                    <button
                      type="button"
                      className="text-sm text-opsflow-text-secondary hover:underline"
                      onClick={() => setShowLogForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : null}

              {logs.length === 0 ? (
                <p className="text-sm text-opsflow-text-muted">
                  No contact log entries yet.
                </p>
              ) : (
                <ul className="m-0 list-none space-y-0 p-0">
                  {logs.map((log) => (
                    <li
                      key={log.id}
                      className="border-b border-opsflow-border py-3 last:border-0"
                    >
                      <div className="font-medium">
                        {log.type} · {log.createdByName}
                      </div>
                      <div className="mt-1 text-sm text-opsflow-text-secondary">
                        {log.notes}
                      </div>
                      <div className="mt-1 text-xs text-opsflow-text-muted">
                        {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="opsflow-card">
              <CommentThread
                entityType="Client"
                entityId={id}
                canRead={canReadComments}
                canWrite={canWriteComments}
                enabled={!!clientQuery.data}
                currentUserId={meQuery.data?.id}
              />
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
