'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { PortalShell } from '@/components/shell/PortalShell';
import { apiFetch } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { homePathForRole, setRoleHint } from '@/lib/post-auth-home';

export function PortalAuthGate({ children }: { children: ReactNode }) {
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

  useEffect(() => {
    if (!meQuery.data) return;
    setRoleHint(meQuery.data.roleCode);
    if (meQuery.data.roleCode !== 'client') {
      router.replace(homePathForRole(meQuery.data.roleCode));
    }
  }, [meQuery.data, router]);

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-opsflow-page-bg text-opsflow-text-secondary">
        Loading…
      </div>
    );
  }

  if (meQuery.data.roleCode !== 'client') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-opsflow-page-bg text-opsflow-text-secondary">
        Redirecting…
      </div>
    );
  }

  return <PortalShell user={meQuery.data}>{children}</PortalShell>;
}
