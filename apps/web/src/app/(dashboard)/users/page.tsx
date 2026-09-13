'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  CreateUserRequest,
  InviteUserRequest,
  InviteUserResponse,
  RoleDto,
  StaffAssignableRoleCode,
  UserStatus,
} from '@opsflow/shared';
import { API_PATHS, STAFF_ASSIGNABLE_ROLE_CODES } from '@opsflow/shared';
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

const ROLE_LABELS: Record<StaffAssignableRoleCode, string> = {
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
};

const DISPLAY_ROLE_LABELS: Record<string, string> = {
  ...ROLE_LABELS,
  client: 'Client',
};

function statusLabel(status: UserStatus): string {
  if (status === 'inactive') return 'Deactivated';
  if (status === 'invited') return 'Invited';
  return 'Active';
}

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [mode, setMode] = useState<'invite' | 'create' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [roleCode, setRoleCode] = useState<StaffAssignableRoleCode | ''>('staff');
  const [formError, setFormError] = useState<string | null>(null);
  const [lastInvite, setLastInvite] = useState<InviteUserResponse | null>(null);
  const [copyHint, setCopyHint] = useState<string | null>(null);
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

  function resetFormFields() {
    setEmail('');
    setPassword('');
    setDisplayName('');
    setPhone('');
    setDepartment('');
    setRoleCode('staff');
    setFormError(null);
  }

  const inviteMutation = useMutation({
    mutationFn: async (body: InviteUserRequest) => {
      return apiFetch<InviteUserResponse>(API_PATHS.usersInvite, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async (data) => {
      resetFormFields();
      setMode(null);
      setLastInvite(data);
      setCopyHint(null);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to invite user');
    },
  });

  const createMutation = useMutation({
    mutationFn: async (body: CreateUserRequest) => {
      return apiFetch<AuthUserDto>(API_PATHS.users, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      resetFormFields();
      setMode(null);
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

  const resendMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiFetch<InviteUserResponse>(API_PATHS.userResendInvite(id), {
        method: 'POST',
      });
    },
    onSuccess: (data) => {
      setLastInvite(data);
      setCopyHint(null);
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({
      id,
      nextRole,
    }: {
      id: string;
      nextRole: StaffAssignableRoleCode;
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
      status: 'active' | 'inactive';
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

  function onInviteSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!roleCode) {
      setFormError('Role is required');
      return;
    }
    inviteMutation.mutate({
      email,
      displayName,
      roleCode,
      phone: phone || null,
      department: department || null,
    });
  }

  function onCreateSubmit(e: FormEvent) {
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

  async function copyActivationUrl(url: string) {
    try {
      await navigator.clipboard.writeText(
        url.startsWith('http') ? url : `${window.location.origin}${url}`,
      );
      setCopyHint('Copied activation URL');
    } catch {
      setCopyHint('Could not copy — select the URL manually');
    }
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;
  const roles = rolesQuery.data ?? [];
  const roleOptions = (roles.length
    ? roles
    : STAFF_ASSIGNABLE_ROLE_CODES.map((code) => ({
        code,
        name: ROLE_LABELS[code],
      }))
  ).filter((r) =>
    (STAFF_ASSIGNABLE_ROLE_CODES as readonly string[]).includes(r.code),
  );

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Manage team access and permissions across the suite."
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="opsflow-btn-gold"
                onClick={() => {
                  setMode('invite');
                  setFormError(null);
                }}
              >
                + Invite user
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => {
                  setMode('create');
                  setFormError(null);
                }}
              >
                Add with password
              </button>
            </div>
          ) : null
        }
      />

      {lastInvite ? (
        <section className="opsflow-card mb-6 border-opsflow-sidebar-accent/30">
          <h2 className="mb-2 text-base font-semibold">Activation link</h2>
          <p className="mb-3 text-sm text-opsflow-text-secondary">
            {lastInvite.emailSent
              ? `Invite email sent to ${lastInvite.user.email}. You can still copy the link below.`
              : `Copy and share this one-time link with ${lastInvite.user.email} (email was not sent — configure SMTP or share manually).`}{' '}
            It expires {new Date(lastInvite.expiresAt).toLocaleString()}.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              className="opsflow-input flex-1 font-mono text-xs"
              readOnly
              value={
                lastInvite.activationUrl.startsWith('http')
                  ? lastInvite.activationUrl
                  : typeof window !== 'undefined'
                    ? `${window.location.origin}${lastInvite.activationUrl}`
                    : lastInvite.activationUrl
              }
            />
            <button
              type="button"
              className="opsflow-btn-primary shrink-0"
              onClick={() => void copyActivationUrl(lastInvite.activationUrl)}
            >
              Copy URL
            </button>
            <button
              type="button"
              className="text-sm text-opsflow-text-secondary hover:underline"
              onClick={() => {
                setLastInvite(null);
                setCopyHint(null);
              }}
            >
              Dismiss
            </button>
          </div>
          {copyHint ? (
            <p className="mt-2 text-sm text-opsflow-success">{copyHint}</p>
          ) : null}
        </section>
      ) : null}

      {mode === 'invite' && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Invite user</h2>
          <form onSubmit={onInviteSubmit} className="grid max-w-xl gap-3">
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
                onChange={(e) => setRoleCode(e.target.value as StaffAssignableRoleCode)}
                required
              >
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
                disabled={inviteMutation.isPending}
                className="opsflow-btn-primary"
              >
                {inviteMutation.isPending ? 'Inviting…' : 'Send invite'}
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => {
                  setMode(null);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {mode === 'create' && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">
            Add user with password
          </h2>
          <form onSubmit={onCreateSubmit} className="grid max-w-xl gap-3">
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
                onChange={(e) => setRoleCode(e.target.value as StaffAssignableRoleCode | '')}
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
                  setMode(null);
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
        <UserEditForm
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['users'] })}
        />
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
                          const next = e.target.value as StaffAssignableRoleCode;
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
                        ? DISPLAY_ROLE_LABELS[u.roleCode] ?? u.roleCode
                        : 'Unassigned')
                    )}
                  </td>
                  <td className={dataTableCellClassName}>
                    <StatusBadge status={statusLabel(u.status)} />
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
                        <button
                          type="button"
                          className="text-opsflow-sidebar-accent hover:underline"
                          onClick={() => setEditingUser(u)}
                        >
                          Edit
                        </button>
                      ) : null}
                      {canWrite && u.status === 'invited' ? (
                        <button
                          type="button"
                          className="text-opsflow-sidebar-accent hover:underline disabled:opacity-50"
                          disabled={resendMutation.isPending}
                          onClick={() => resendMutation.mutate(u.id)}
                        >
                          Resend invite
                        </button>
                      ) : null}
                      {canWrite &&
                      u.id !== meQuery.data.id &&
                      u.status !== 'invited' ? (
                        <button
                          type="button"
                          className="text-opsflow-danger hover:underline disabled:opacity-50"
                          disabled={statusMutation.isPending}
                          onClick={() => {
                            if (
                              !window.confirm(
                                u.status === 'inactive'
                                  ? 'Restore this user access?'
                                  : 'Remove this user access?',
                              )
                            ) {
                              return;
                            }
                            statusMutation.mutate({
                              id: u.id,
                              status:
                                u.status === 'inactive' ? 'active' : 'inactive',
                            });
                          }}
                        >
                          {u.status === 'inactive'
                            ? 'Restore access'
                            : 'Remove access'}
                        </button>
                      ) : null}
                      {canWrite &&
                      u.id !== meQuery.data.id &&
                      u.status === 'invited' ? (
                        <button
                          type="button"
                          className="text-opsflow-danger hover:underline disabled:opacity-50"
                          disabled={statusMutation.isPending}
                          onClick={() => {
                            if (
                              !window.confirm(
                                'Deactivate this invited user?',
                              )
                            ) {
                              return;
                            }
                            statusMutation.mutate({
                              id: u.id,
                              status: 'inactive',
                            });
                          }}
                        >
                          Deactivate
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
