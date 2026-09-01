'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, ChangePasswordRequest, UpdateMeRequest } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiError, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  useEffect(() => {
    if (!meQuery.data) return;
    setDisplayName(meQuery.data.displayName ?? '');
    setPhone(meQuery.data.phone ?? '');
    setDepartment(meQuery.data.department ?? '');
  }, [meQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (body: UpdateMeRequest) => {
      return apiFetch<AuthUserDto>(API_PATHS.usersMe, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      setFormError(null);
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    onError: (err: unknown) => {
      setSaved(false);
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to update profile');
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async (body: ChangePasswordRequest) => apiFetch<void>(API_PATHS.userPassword, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => { setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPasswordError(null); setPasswordSaved(true); },
    onError: (err: unknown) => { setPasswordSaved(false); setPasswordError(err instanceof ApiError ? err.message : 'Failed to change password'); },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    setFormError(null);
    saveMutation.mutate({
      displayName,
      phone: phone || null,
      department: department || null,
    });
  }

  function onPasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordSaved(false);
    if (newPassword !== confirmPassword) { setPasswordError('New passwords do not match'); return; }
    setPasswordError(null);
    passwordMutation.mutate({ currentPassword, newPassword });
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  const me = meQuery.data;

  return (
    <div>
      <PageHeader
        title="My profile"
        subtitle="Update your contact details. Email and role are managed by admins."
        actions={
          <Link
            href={`/users/${me.id}/login-activity`}
            className="rounded-card border border-opsflow-border px-4 py-2.5 text-sm font-medium hover:bg-opsflow-page-bg"
          >
            Login activity
          </Link>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-opsflow-text-secondary">
        <span>{me.email}</span>
        <span>·</span>
        <span>{me.roleCode ?? 'unassigned'}</span>
        <StatusBadge
          status={me.status === 'inactive' ? 'Deactivated' : 'Active'}
        />
      </div>

      <section className="opsflow-card max-w-xl">
        <form onSubmit={onSubmit} className="grid gap-3">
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
          {formError ? (
            <p role="alert" className="m-0 text-sm text-opsflow-danger">
              {formError}
            </p>
          ) : null}
          {saved ? (
            <p className="m-0 text-sm text-opsflow-success">Profile saved.</p>
          ) : null}
          <div>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="opsflow-btn-primary"
            >
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </section>

      <section className="opsflow-card mt-6 max-w-xl">
        <h2 className="mb-4 text-base font-semibold">Change password</h2>
        <form onSubmit={onPasswordSubmit} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">Current password<input className="opsflow-input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" /></label>
          <label className="grid gap-1 text-sm font-medium">New password<input className="opsflow-input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
          <label className="grid gap-1 text-sm font-medium">Confirm new password<input className="opsflow-input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
          {passwordError ? <p role="alert" className="m-0 text-sm text-opsflow-danger">{passwordError}</p> : null}
          {passwordSaved ? <p className="m-0 text-sm text-opsflow-success">Password changed.</p> : null}
          <div><button type="submit" disabled={passwordMutation.isPending} className="opsflow-btn-primary">{passwordMutation.isPending ? 'Changing…' : 'Change password'}</button></div>
        </form>
      </section>
    </div>
  );
}
