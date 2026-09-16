'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto, ServiceRequestDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';

/** DS-MY-SERVICES — portal request list (service-005). */
export default function PortalMyServicesPage() {
  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('service-requests:read') ?? false;

  const listQuery = useQuery({
    queryKey: ['service-requests', { portal: true }],
    enabled: canRead,
    queryFn: () => apiFetch<{ data: ServiceRequestDto[] }>(API_PATHS.serviceRequests),
  });

  const requests = listQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="My Services"
        subtitle="Track the status and delivery progress of your requests."
        actions={
          <Link href="/portal/services" className="opsflow-btn-primary">
            Browse services
          </Link>
        }
      />

      {listQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading your requests…</p>
      ) : requests.length === 0 ? (
        <div className="opsflow-card text-center">
          <p className="m-0 text-sm text-opsflow-text-secondary">
            You have not submitted any service requests yet.
          </p>
          <Link
            href="/portal/services"
            className="opsflow-btn-primary mt-4 inline-flex"
          >
            Browse the service catalog
          </Link>
        </div>
      ) : (
        <div className="opsflow-card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-opsflow-surface text-left text-opsflow-text-secondary">
              <tr>
                <th className="p-4 font-medium">Request</th>
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium">Current stage</th>
                <th className="p-4 font-medium">Progress</th>
                <th className="p-4 font-medium">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-opsflow-border">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-opsflow-surface/50">
                  <td className="p-4">
                    <Link
                      href={`/portal/service-requests/${req.id}`}
                      className="font-medium text-opsflow-sidebar-accent hover:underline"
                    >
                      {req.title}
                    </Link>
                    <div className="text-xs text-opsflow-text-muted">
                      {req.serviceName}
                    </div>
                  </td>
                  <td className="p-4">
                    <StatusBadge status={req.status} />
                  </td>
                  <td className="p-4 text-opsflow-text-secondary">
                    {req.currentStageName ?? '—'}
                  </td>
                  <td className="p-4 text-opsflow-text-secondary">
                    {req.progressPercent}%
                  </td>
                  <td className="p-4">
                    <SlaBadge slaState={req.slaState} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
