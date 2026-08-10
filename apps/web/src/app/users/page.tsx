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
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

const ROLE_LABELS: Record<RoleCode, string> = {
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
};

export default function UsersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode | ''>('');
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

  const canWrite = meQuery.data?.permissions.includes('users:write') ?? false;

  const usersQuery = useQuery({
    queryKey: ['users', { page, pageSize }],
    enabled: hasToken === true && !!meQuery.data,
    queryFn: () =>
      apiFetchPaginated<AuthUserDto>(
        `${API_PATHS.users}?page=${page}&pageSize=${pageSize}`,
      ),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    enabled: hasToken === true && !!meQuery.data,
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
    if (roleCode) {
      body.roleCode = roleCode;
    }
    createMutation.mutate(body);
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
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
    <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>Users</h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {usersQuery.isLoading ? <p>Loading users…</p> : null}
      {usersQuery.isError ? (
        <p role="alert">Failed to load users.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem' }}>
          {users.map((u) => (
            <li
              key={u.id}
              style={{
                padding: '0.75rem 0',
                borderBottom: '1px solid #ddd',
              }}
            >
              <strong>{u.name ?? u.displayName}</strong> ({u.email}) —{' '}
              {u.roleCode ? ROLE_LABELS[u.roleCode] ?? u.roleCode : 'unassigned'}
              {' · '}
              {u.status === 'inactive' ? 'Inactive' : 'Active'}
              {u.isPlatformAdmin ? ' · platform admin' : ''}
              {canWrite ? (
                <label style={{ display: 'block', marginTop: 8 }}>
                  <span style={{ marginRight: 8 }}>Role</span>
                  <select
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
                </label>
              ) : null}
              {canWrite && u.id !== meQuery.data.id ? (
                <button
                  type="button"
                  style={{ marginTop: 8 }}
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({
                      id: u.id,
                      status: u.status === 'inactive' ? 'active' : 'inactive',
                    })
                  }
                >
                  {u.status === 'inactive' ? 'Activate' : 'Deactivate'}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {meta && meta.total > pageSize ? (
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem' }}>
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

      {canWrite ? (
        <section>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
            Create user
          </h2>
          <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Name</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                style={{ padding: '0.5rem 0.6rem' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{ padding: '0.5rem 0.6rem' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Initial password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                style={{ padding: '0.5rem 0.6rem' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Phone</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{ padding: '0.5rem 0.6rem' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Department</span>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                style={{ padding: '0.5rem 0.6rem' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Role</span>
              <select
                value={roleCode}
                onChange={(e) =>
                  setRoleCode(e.target.value as RoleCode | '')
                }
                style={{ padding: '0.5rem 0.6rem' }}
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
              <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
                {formError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={createMutation.isPending}
              style={{ padding: '0.6rem 1rem', cursor: 'pointer' }}
            >
              {createMutation.isPending ? 'Creating…' : 'Create user'}
            </button>
          </form>
        </section>
      ) : (
        <p style={{ opacity: 0.75 }}>
          You can view users but do not have permission to create them.
        </p>
      )}
    </main>
  );
}
