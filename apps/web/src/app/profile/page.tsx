'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, UpdateMeRequest } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
        My profile
      </h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>
      <p style={{ marginBottom: '1rem', opacity: 0.8 }}>
        {meQuery.data.email} — {meQuery.data.roleCode ?? 'unassigned'} ·{' '}
        {meQuery.data.status}
      </p>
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
        {formError ? (
          <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
            {formError}
          </p>
        ) : null}
        {saved ? (
          <p style={{ color: '#1e5b38', margin: 0 }}>Profile saved.</p>
        ) : null}
        <button
          type="submit"
          disabled={saveMutation.isPending}
          style={{ padding: '0.6rem 1rem', cursor: 'pointer' }}
        >
          {saveMutation.isPending ? 'Saving…' : 'Save'}
        </button>
      </form>
    </main>
  );
}
