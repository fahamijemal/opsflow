'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  AuthUserDto,
  LoginActivityDto,
} from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationBar } from '@/components/ui/TablePagination';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function LoginActivityPage() {
  const params = useParams<{ id: string }>();
  const userId = params.id;
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.id === userId ||
    (meQuery.data?.permissions.includes('users:read') ?? false);

  const userQuery = useQuery({
    queryKey: ['users', userId],
    enabled: !!meQuery.data && canRead && !!userId,
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.user(userId)),
  });

  const activityQuery = useQuery({
    queryKey: ['users', userId, 'login-activity', { page, pageSize }],
    enabled: !!meQuery.data && canRead && !!userId,
    queryFn: () =>
      apiFetchPaginated<LoginActivityDto>(
        API_PATHS.userLoginActivity(userId, page, pageSize),
      ),
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Login activity" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view this login activity.
        </p>
        <Link
          href="/users"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back to users
        </Link>
      </div>
    );
  }

  const rows = activityQuery.data?.data ?? [];
  const meta = activityQuery.data?.meta;
  const subject = userQuery.data;

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Users', href: '/users' },
          {
            label: subject?.displayName ?? 'User',
            href: '/users',
          },
          { label: 'Login activity' },
        ]}
      />
      <PageHeader
        title="Login activity"
        subtitle={
          subject
            ? `${subject.displayName} (${subject.email})`
            : 'Recent login attempts for this account.'
        }
      />

      {activityQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading activity…</p>
      ) : null}
      {activityQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load login activity.
        </p>
      ) : null}
      {!activityQuery.isLoading && rows.length === 0 ? (
        <p className="text-opsflow-text-muted">No login attempts recorded.</p>
      ) : null}

      {rows.length > 0 ? (
        <ul className="opsflow-card m-0 mb-6 list-none space-y-0 p-0 px-6 py-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="border-b border-opsflow-border py-3 last:border-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={row.success ? 'Active' : 'Rejected'} />
                <span className="text-sm text-opsflow-text-secondary">
                  {new Date(row.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="mt-1 text-sm text-opsflow-text-muted">
                IP {row.ipAddress ?? 'unknown'}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {meta ? (
        <TablePaginationBar
          page={page}
          pageSize={pageSize}
          total={meta.total}
          rowCount={rows.length}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
