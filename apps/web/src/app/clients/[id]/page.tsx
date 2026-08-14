'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  ContactLogDto,
  ContactLogType,
  DocumentDto,
} from '@opsflow/shared';
import { API_PATHS, CONTACT_LOG_TYPES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [type, setType] = useState<ContactLogType>('call');
  const [notes, setNotes] = useState('');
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

  const canRead =
    meQuery.data?.permissions.includes('clients:read') ?? false;
  const canLog =
    meQuery.data?.permissions.includes('clients:contact:write') ?? false;
  const canReadDocuments =
    meQuery.data?.permissions.includes('documents:read') ?? false;
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;

  const clientQuery = useQuery({
    queryKey: ['clients', id],
    enabled: canRead && !!id,
    queryFn: () => apiFetch<ClientDto>(API_PATHS.client(id)),
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { linkedEntityType: 'Client', linkedEntityId: id }],
    enabled: canReadDocuments && !!id,
    queryFn: () => {
      const params = new URLSearchParams({
        page: '1',
        pageSize: '50',
        linkedEntityType: 'Client',
        linkedEntityId: id,
      });
      return apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?${params.toString()}`,
      );
    },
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
      await queryClient.invalidateQueries({ queryKey: ['clients', id] });
    },
    onError: (err: unknown) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to add log');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate();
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
        <p role="alert">You do not have permission to view this client.</p>
        <Link href="/clients">Back</Link>
      </main>
    );
  }

  const client = clientQuery.data;
  const logs = client?.contactLogs ?? [];
  const occupancy = client?.occupancyRecords ?? [];
  const linkedDocs = documentsQuery.data?.data ?? [];

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
      <p>
        <Link href="/clients">← Clients</Link>
      </p>
      {clientQuery.isLoading ? <p>Loading client…</p> : null}
      {clientQuery.isError ? (
        <p role="alert">Failed to load client.</p>
      ) : null}
      {client ? (
        <>
          <h1 style={{ fontSize: '1.75rem', margin: '0.75rem 0 0.25rem' }}>
            {client.name}
          </h1>
          <p style={{ opacity: 0.85, marginBottom: '1.5rem' }}>
            {client.type} · {client.email}
            {client.phone ? ` · ${client.phone}` : ''} ·{' '}
            <strong>{client.status}</strong>
          </p>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.2rem' }}>Linked properties</h2>
            {occupancy.length === 0 ? (
              <p>No linked properties via occupancy yet.</p>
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
                      <Link href={`/properties/${row.propertyId}`}>
                        {row.propertyName}
                      </Link>
                    </div>
                    <div style={{ opacity: 0.8, marginTop: 4 }}>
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
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>Linked documents</h2>
              {documentsQuery.isLoading ? <p>Loading documents…</p> : null}
              {documentsQuery.isError ? (
                <p role="alert">Failed to load documents.</p>
              ) : null}
              {!documentsQuery.isLoading && linkedDocs.length === 0 ? (
                <p>No documents linked to this client.</p>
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

          {canLog ? (
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>Add contact log</h2>
              <form
                onSubmit={onSubmit}
                style={{ display: 'grid', gap: '0.75rem', maxWidth: 480 }}
              >
                <label>
                  Type
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as ContactLogType)}
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  >
                    {CONTACT_LOG_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Notes
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    required
                    rows={3}
                    style={{ display: 'block', width: '100%', marginTop: 4 }}
                  />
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
                  {createMutation.isPending ? 'Saving…' : 'Add entry'}
                </button>
              </form>
            </section>
          ) : null}

          <section>
            <h2 style={{ fontSize: '1.2rem' }}>Contact history</h2>
            {logs.length === 0 ? (
              <p>No contact log entries yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {logs.map((log) => (
                  <li
                    key={log.id}
                    style={{
                      borderBottom: '1px solid #eee',
                      padding: '0.85rem 0',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {log.type} · {log.createdByName}
                    </div>
                    <div style={{ marginTop: 4 }}>{log.notes}</div>
                    <div style={{ opacity: 0.7, marginTop: 4 }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <CommentThread
            entityType="Client"
            entityId={id}
            canRead={canReadComments}
            canWrite={canWriteComments}
            enabled={!!clientQuery.data}
            currentUserId={meQuery.data?.id}
          />
        </>
      ) : null}
    </main>
  );
}
