'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { getAccessToken } from '@/lib/auth-token';
import { apiFetch } from '@/lib/api';

/** DS-PORTAL-HOME — client portal landing (customer-006). */
export default function PortalHomePage() {
  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const name = meQuery.data?.displayName || meQuery.data?.name || 'there';

  return (
    <div>
      <PageHeader
        title="Client portal"
        subtitle={`Welcome, ${name}. Track your service requests and keep your profile up to date.`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/portal/my-services"
          className="opsflow-card block no-underline transition hover:border-opsflow-sidebar-accent"
        >
          <h2 className="m-0 text-base font-semibold text-opsflow-text-primary">
            My Services
          </h2>
          <p className="mt-2 mb-0 text-sm text-opsflow-text-secondary">
            View status and progress on your requests.
          </p>
        </Link>
        <Link
          href="/portal/services"
          className="opsflow-card block no-underline transition hover:border-opsflow-sidebar-accent"
        >
          <h2 className="m-0 text-base font-semibold text-opsflow-text-primary">
            Browse services
          </h2>
          <p className="mt-2 mb-0 text-sm text-opsflow-text-secondary">
            Explore the published catalog and submit a request.
          </p>
        </Link>
        <Link
          href="/portal/profile"
          className="opsflow-card block no-underline transition hover:border-opsflow-sidebar-accent"
        >
          <h2 className="m-0 text-base font-semibold text-opsflow-text-primary">
            Profile
          </h2>
          <p className="mt-2 mb-0 text-sm text-opsflow-text-secondary">
            Update your contact and company details.
          </p>
        </Link>
      </div>
    </div>
  );
}
