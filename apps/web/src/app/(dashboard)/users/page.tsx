'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  CreateUserRequest,
  RoleCode,
  RoleDto,
  UserStatus,
} from '@opsflow/shared';
import { API_PATHS, ROLE_CODES } from '@opsflow/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationFooter } from '@/components/ui/TablePagination';
import { PermissionMatrixGrid } from '@/components/ui/PermissionMatrixGrid';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { UserEditForm } from '@/components/users/UserEditForm';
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
};

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode | ''>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUserDto | null>(null);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canWrite = meQuery.data?.permissions.includes('users:write') ?? false;
  const canRoles = meQuery.data?.permissions.includes('roles:read') ?? false;

  const usersQuery = useQuery({
    queryKey: ['users', { page, pageSize }],
    enabled: !!meQuery.data,
    queryFn: () =>
      apiFetchPaginated<AuthUserDto>(
        `${API_PATHS.users}?page=${page}&pageSize=${pageSize}`,
      ),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    enabled: !!meQuery.data,
    queryFn: () => apiFetch<RoleDto[]>(API_PATHS.roles),
  });

  const createMutation = useMutation({
    mutationFn: async (body: CreateUserRequest) => {
      return apiFetch<AuthUserDto>(API_PATHS.users, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      setEmail('');
      setPassword('');
      setDisplayName('');
      setPhone('');
      setDepartment('');
      setRoleCode('');
      setFormError(null);
      setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to create user');
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({
      id,
      nextRole,
    }: {
      id: string;
      nextRole: RoleCode;
    }) => {
      return apiFetch<AuthUserDto>(API_PATHS.userRole(id), {
        method: 'PATCH',
        body: JSON.stringify({ roleCode: nextRole }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: UserStatus;
    }) => {
      return apiFetch<AuthUserDto>(API_PATHS.userStatus(id), {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const body: CreateUserRequest = {
      email,
      password,
      displayName,
      phone: phone || null,
      department: department || null,
    };
    if (roleCode) body.roleCode = roleCode;
    createMutation.mutate(body);
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;
  const roles = rolesQuery.data ?? [];
  const roleOptions = roles.length
    ? roles
    : ROLE_CODES.map((code) => ({
        code,
        name: ROLE_LABELS[code],
      }));

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Manage team access and permissions across the suite."
        actions={
          canWrite ? (
            <button
              type="button"
              className="opsflow-btn-gold"
              onClick={() => setShowForm(true)}
            >
              + Add user
            </button>
          ) : null
        }
      />

      {showForm && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Create user</h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <label className="grid gap-1 text-sm font-medium">
              Name
              <input
                className="opsflow-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Email
              <input
                className="opsflow-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Initial password
              <input
                className="opsflow-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Phone
              <input
                className="opsflow-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Department
              <input
                className="opsflow-input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Role
              <select
                className="opsflow-input"
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value as RoleCode | '')}
              >
                <option value="">Unassigned</option>
                {roleOptions.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name ?? r.code}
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
                {createMutation.isPending ? 'Creating…' : 'Create user'}
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => {
                  setShowForm(false);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {editingUser && canWrite ? (
        <UserEditForm user={editingUser} onClose={() => setEditingUser(null)} onSaved={() => queryClient.invalidateQueries({ queryKey: ['users'] })} />
      ) : null}

      {usersQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading users…</p>
      ) : null}
      {usersQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load users.
        </p>
      ) : null}

      {!usersQuery.isLoading && !usersQuery.isError ? (
        <DataTableShell
          footer={
            meta ? (
              <TablePaginationFooter
                page={page}
                pageSize={pageSize}
                total={meta.total}
                rowCount={users.length}
                onPageChange={setPage}
              />
            ) : null
          }
        >
          <table className={dataTableClassName}>
            <thead>
              <tr>
                <th className={dataTableHeadClassName}>Name</th>
                <th className={dataTableHeadClassName}>Department</th>
                <th className={dataTableHeadClassName}>Role</th>
                <th className={dataTableHeadClassName}>Status</th>
                <th className={dataTableHeadClassName}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-opsflow-page-bg/80">
                  <td className={dataTableCellClassName}>
                    <div className="font-medium">
                      {u.name ?? u.displayName}
                    </div>
                    <div className="text-xs text-opsflow-text-muted">
                      {u.email}
                    </div>
                  </td>
                  <td className={dataTableCellClassName}>
                    {u.department ?? '—'}
                  </td>
                  <td className={dataTableCellClassName}>
                    {canWrite ? (
                      <select
                        className="opsflow-input py-1.5"
                        value={u.roleCode ?? ''}
                        onChange={(e) => {
                          const next = e.target.value as RoleCode;
                          if (!next || next === u.roleCode) return;
                          roleMutation.mutate({ id: u.id, nextRole: next });
                        }}
                      >
                        {!u.roleCode ? (
                          <option value="" disabled>
                            Unassigned
                          </option>
                        ) : null}
                        {roleOptions.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.name ?? r.code}
                          </option>
                        ))}
                      </select>
                    ) : (
                      (u.roleCode
                        ? ROLE_LABELS[u.roleCode] ?? u.roleCode
                        : 'Unassigned')
                    )}
                  </td>
                  <td className={dataTableCellClassName}>
                    <StatusBadge
                      status={u.status === 'inactive' ? 'Deactivated' : 'Active'}
                    />
                  </td>
                  <td className={dataTableCellClassName}>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <Link
                        href={`/users/${u.id}/login-activity`}
                        className="text-opsflow-sidebar-accent hover:underline"
                      >
                        Activity
                      </Link>
                      {canWrite ? (
                        <button type="button" className="text-opsflow-sidebar-accent hover:underline" onClick={() => setEditingUser(u)}>Edit</button>
                      ) : null}
                      {canWrite && u.id !== meQuery.data.id ? (
                        <button
                          type="button"
                          className="text-opsflow-danger hover:underline disabled:opacity-50"
                          disabled={statusMutation.isPending}
                          onClick={() => {
                            if (!window.confirm(u.status === 'inactive' ? 'Restore this user access?' : 'Remove this user access?')) return;
                            statusMutation.mutate({
                              id: u.id,
                              status:
                                u.status === 'inactive' ? 'active' : 'inactive',
                            });
                          }}

                        >
                          {u.status === 'inactive' ? 'Restore access' : 'Remove access'}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      ) : null}

      {canRoles ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold text-opsflow-text-primary">
            Permission Matrix
          </h2>
          <p className="mt-1 mb-4 text-sm text-opsflow-text-secondary">
            Default access levels by role across modules.{' '}
            <Link
              href="/admin"
              className="text-opsflow-sidebar-accent hover:underline"
            >
              View full permission codes
            </Link>
          </p>
          {rolesQuery.isLoading ? (
            <p className="text-opsflow-text-secondary">Loading matrix…</p>
          ) : null}
          {rolesQuery.data && rolesQuery.data.length > 0 ? (
            <PermissionMatrixGrid roles={rolesQuery.data} />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
