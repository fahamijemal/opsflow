'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto, ServiceDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

/** DS-SERVICE-CATALOG (portal mode) — service-002. */
export default function PortalServicesPage() {
  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead = meQuery.data?.permissions.includes('services:read') ?? false;

  const listQuery = useQuery({
    queryKey: ['services', { portal: true }],
    enabled: canRead,
    queryFn: () => apiFetch<{ data: ServiceDto[] }>(API_PATHS.services),
  });

  const services = listQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Browse services"
        subtitle="Explore what we offer, then submit a request for the one you need."
      />

      {listQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading services…</p>
      ) : services.length === 0 ? (
        <p className="text-opsflow-text-secondary">
          No services are published yet. Please check back soon.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((svc) => (
            <article key={svc.id} className="opsflow-card flex flex-col">
              <div className="mb-2 flex items-start justify-between gap-2">
                <h2 className="m-0 text-base font-semibold text-opsflow-text-primary">
                  {svc.name}
                </h2>
                <StatusBadge status={svc.status} />
              </div>
              <p className="text-xs font-medium text-opsflow-text-muted">
                {svc.category}
              </p>
              {svc.description ? (
                <p className="mt-2 text-sm text-opsflow-text-secondary">
                  {svc.description}
                </p>
              ) : null}
              {svc.estimatedDurationDays ? (
                <p className="mt-2 text-xs text-opsflow-text-muted">
                  Typical duration: ~{svc.estimatedDurationDays} days
                </p>
              ) : null}
              <div className="mt-4 flex flex-1 items-end">
                <Link
                  href={`/portal/services/request?serviceId=${svc.id}`}
                  className="opsflow-btn-primary"
                >
                  Request this service
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
