'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { NotificationBell } from '@/components/notification-bell';
import { apiFetch } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

export default function HomePage() {
  const router = useRouter();
  const [hasToken, setHasToken] = useState<boolean | null>(null);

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

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  const user = meQuery.data;

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '2rem', margin: '0.5rem 0 1rem' }}>Signed in</h1>
      <p style={{ lineHeight: 1.6 }}>
        {user.displayName} ({user.email}) — {user.roleCode ?? 'unassigned'}
        {user.isPlatformAdmin ? ' · platform admin' : ''}
      </p>
      <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <p style={{ margin: 0, display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        <Link href="/profile">My profile</Link>
        <Link href="/users">Manage users</Link>
        {user.permissions.includes('audit:read') ? (
          <Link href="/audit">Audit events</Link>
        ) : null}
        {user.permissions.includes('files:read') ? (
          <Link href="/files">Files</Link>
        ) : null}
        {user.permissions.includes('documents:read') ? (
          <Link href="/documents">Documents</Link>
        ) : null}
        {user.permissions.includes('properties:read') ? (
          <Link href="/properties">Properties</Link>
        ) : null}
        {user.permissions.includes('clients:read') ? (
          <Link href="/clients">Clients</Link>
        ) : null}
        {user.permissions.includes('workflows:read') ? (
          <Link href="/workflows">Workflows</Link>
        ) : null}
        </p>
        {user.permissions.includes('notifications:read') ? (
          <NotificationBell enabled />
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => {
          clearAccessToken();
          router.replace('/login');
        }}
        style={{ marginTop: '1.5rem', padding: '0.5rem 1rem', cursor: 'pointer' }}
      >
        Sign out
      </button>
    </main>
  );
}
