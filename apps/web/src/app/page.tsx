'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { homePathForRole, setRoleHint } from '@/lib/post-auth-home';

/** Root → role-aware home (portal for clients, dashboard for staff). */
export default function RootPage() {
  const router = useRouter();
  const [hasToken, setHasToken] = useState<boolean | null>(null);

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: hasToken === true,
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  useEffect(() => {
    if (hasToken === false) {
      router.replace('/login');
      return;
    }
    if (meQuery.data) {
      setRoleHint(meQuery.data.roleCode);
      router.replace(homePathForRole(meQuery.data.roleCode));
    }
  }, [hasToken, meQuery.data, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-opsflow-page-bg text-opsflow-text-secondary">
      Loading…
    </div>
  );
}
