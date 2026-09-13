'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto, PermissionCode, RoleCode, RoleDto } from '@opsflow/shared';
import { API_PATHS, ROLE_CODES } from '@opsflow/shared';
import { useMemo } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const ROLE_LABELS: Record<RoleCode, string> = {
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
  client: 'Client',
};

export default function PermissionMatrixPage() {
  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead = meQuery.data?.permissions.includes('roles:read') ?? false;

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    enabled: !!meQuery.data && canRead,
    queryFn: () => apiFetch<RoleDto[]>(API_PATHS.roles),
  });

  const permissions = useMemo(() => {
    const set = new Set<PermissionCode>();
    for (const role of rolesQuery.data ?? []) {
      for (const code of role.permissions) {
        set.add(code);
      }
    }
    return [...set].sort();
  }, [rolesQuery.data]);

  const granted = useMemo(() => {
    const map = new Map<RoleCode, Set<string>>();
    for (const role of rolesQuery.data ?? []) {
      map.set(role.code, new Set(role.permissions));
    }
    return map;
  }, [rolesQuery.data]);

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Permission matrix" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view the permission matrix.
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

  return (
    <div>
      <PageHeader
        title="Permission matrix"
        subtitle="Read-only view of packages/config/permission-matrix.json. Changes require a coordinator-reviewed pull request."
        actions={
          <Link
            href="/users"
            className="rounded-card border border-opsflow-border px-4 py-2.5 text-sm font-medium hover:bg-opsflow-page-bg"
          >
            ← Users
          </Link>
        }
      />

      {rolesQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading matrix…</p>
      ) : null}
      {rolesQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load permission matrix.
        </p>
      ) : null}

      {permissions.length > 0 ? (
        <DataTableShell>
          <table className={`${dataTableClassName} min-w-[480px]`}>
            <thead>
              <tr>
                <th className={dataTableHeadClassName}>Permission</th>
                {ROLE_CODES.map((code) => (
                  <th
                    key={code}
                    className={`${dataTableHeadClassName} text-center`}
                  >
                    {ROLE_LABELS[code]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((code) => (
                <tr key={code} className="hover:bg-opsflow-page-bg/80">
                  <td
                    className={`${dataTableCellClassName} font-mono text-xs`}
                  >
                    {code}
                  </td>
                  {ROLE_CODES.map((role) => {
                    const yes = granted.get(role)?.has(code) ?? false;
                    return (
                      <td
                        key={role}
                        className={`${dataTableCellClassName} text-center`}
                      >
                        {yes ? (
                          <span className="font-medium text-opsflow-success">
                            Yes
                          </span>
                        ) : (
                          <span className="text-opsflow-text-muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      ) : null}
    </div>
  );
}
