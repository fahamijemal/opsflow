'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuditEventDto, AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useState } from 'react';
import { apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationBar } from '@/components/ui/TablePagination';

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead = meQuery.data?.permissions.includes('audit:read') ?? false;

  const eventsQuery = useQuery({
    queryKey: ['audit-events', { page, pageSize }],
    enabled: !!meQuery.data && canRead,
    queryFn: () =>
      apiFetchPaginated<AuditEventDto>(
        `${API_PATHS.auditEvents}?page=${page}&pageSize=${pageSize}`,
      ),
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Audit events" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view audit events.
        </p>
      </div>
    );
  }

  const events = eventsQuery.data?.data ?? [];
  const meta = eventsQuery.data?.meta;

  return (
    <div>
      <PageHeader
        title="Audit events"
        subtitle="System activity across modules."
      />

      {eventsQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading events…</p>
      ) : null}
      {eventsQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load audit events.
        </p>
      ) : (
        <ul className="opsflow-card m-0 mb-6 list-none space-y-0 p-0 px-6 py-2">
          {events.map((e) => (
            <li
              key={e.id}
              className="border-b border-opsflow-border py-3 last:border-0"
            >
              <div className="font-medium text-opsflow-text-primary">
                {e.action} · {e.resourceType}
                {e.resourceId ? ` · ${e.resourceId}` : ''}
              </div>
              <div className="mt-1 text-sm text-opsflow-text-secondary">
                {new Date(e.createdAt).toLocaleString()}
                {e.actorUserId ? ` · actor ${e.actorUserId}` : ''}
              </div>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-card bg-opsflow-page-bg p-2 text-xs text-opsflow-text-muted">
                {JSON.stringify(e.metadata)}
              </pre>
            </li>
          ))}
          {events.length === 0 && !eventsQuery.isLoading ? (
            <li className="py-4 text-sm text-opsflow-text-muted">
              No audit events yet.
            </li>
          ) : null}
        </ul>
      )}

      {meta ? (
        <TablePaginationBar
          page={page}
          pageSize={pageSize}
          total={meta.total}
          rowCount={events.length}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
