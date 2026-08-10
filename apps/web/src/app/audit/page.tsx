'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuditEventDto, AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

export default function AuditPage() {
  const router = useRouter();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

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

  const canRead = meQuery.data?.permissions.includes('audit:read') ?? false;

  const eventsQuery = useQuery({
    queryKey: ['audit-events', { page, pageSize }],
    enabled: hasToken === true && !!meQuery.data && canRead,
    queryFn: () =>
      apiFetchPaginated<AuditEventDto>(
        `${API_PATHS.auditEvents}?page=${page}&pageSize=${pageSize}`,
      ),
  });

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 900, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 900, margin: '0 auto' }}>
        <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
          OpsFlow
        </p>
        <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
          Audit events
        </h1>
        <p role="alert">You do not have permission to view audit events.</p>
        <p>
          <Link href="/">Home</Link>
        </p>
      </main>
    );
  }

  const events = eventsQuery.data?.data ?? [];
  const meta = eventsQuery.data?.meta;

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 900, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
        Audit events
      </h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {eventsQuery.isLoading ? <p>Loading events…</p> : null}
      {eventsQuery.isError ? (
        <p role="alert">Failed to load audit events.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem' }}>
          {events.map((e) => (
            <li
              key={e.id}
              style={{
                padding: '0.85rem 0',
                borderBottom: '1px solid #ddd',
              }}
            >
              <div>
                <strong>{e.action}</strong> · {e.resourceType}
                {e.resourceId ? ` · ${e.resourceId}` : ''}
              </div>
              <div style={{ fontSize: '0.9rem', opacity: 0.8, marginTop: 4 }}>
                {new Date(e.createdAt).toLocaleString()}
                {e.actorUserId ? ` · actor ${e.actorUserId}` : ''}
              </div>
              <pre
                style={{
                  margin: '0.5rem 0 0',
                  fontSize: '0.8rem',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  opacity: 0.85,
                }}
              >
                {JSON.stringify(e.metadata)}
              </pre>
            </li>
          ))}
          {events.length === 0 && !eventsQuery.isLoading ? (
            <li style={{ opacity: 0.75 }}>No audit events yet.</li>
          ) : null}
        </ul>
      )}

      {meta && meta.total > pageSize ? (
        <div style={{ display: 'flex', gap: '0.75rem' }}>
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
