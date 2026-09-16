'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ServiceRequestDto,
  ServiceRequestStatus,
} from '@opsflow/shared';
import { API_PATHS, SERVICE_REQUEST_STATUSES, SLA_STATES } from '@opsflow/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { FilterBar } from '@/components/ui/FilterBar';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';

type Applied = {
  status: string;
  slaState: string;
  assignedToMe: boolean;
};

const EMPTY: Applied = { status: '', slaState: '', assignedToMe: false };

/** DS-REQUEST-QUEUE — staff service request queue (service-007). */
export default function ServiceRequestQueuePage() {
  const [status, setStatus] = useState('');
  const [slaState, setSlaState] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [applied, setApplied] = useState<Applied>(EMPTY);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('service-requests:read') ?? false;

  const listQuery = useQuery({
    queryKey: ['service-requests', applied],
    enabled: canRead,
    queryFn: () => {
      const params = new URLSearchParams();
      if (applied.status) params.set('status', applied.status);
      if (applied.slaState) params.set('slaState', applied.slaState);
      if (applied.assignedToMe) params.set('assignedTo', 'me');
      const qs = params.toString();
      return apiFetch<{ data: ServiceRequestDto[] }>(
        `${API_PATHS.serviceRequests}${qs ? `?${qs}` : ''}`,
      );
    },
  });

  function onFilter(e: FormEvent) {
    e.preventDefault();
    setApplied({ status, slaState, assignedToMe });
  }

  if (meQuery.data && !canRead) {
    return (
      <div>
        <PageHeader title="Service requests" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view the request queue.
        </p>
      </div>
    );
  }

  const rows = listQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Service requests"
        subtitle="Delivery workload across every client — filter by assignee, status, and SLA."
      />

      <FilterBar>
        <form onSubmit={onFilter} className="flex flex-wrap items-end gap-3 w-full">
          <label className="grid gap-1 text-xs font-medium">
            Status
            <select
              className="opsflow-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {SERVICE_REQUEST_STATUSES.map((s: ServiceRequestStatus) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium">
            SLA
            <select
              className="opsflow-input"
              value={slaState}
              onChange={(e) => setSlaState(e.target.value)}
            >
              <option value="">All SLA states</option>
              {SLA_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 self-end text-sm font-medium">
            <input
              type="checkbox"
              checked={assignedToMe}
              onChange={(e) => setAssignedToMe(e.target.checked)}
            />
            Assigned to me
          </label>

          <button type="submit" className="opsflow-btn-outline self-end">
            Apply
          </button>
          <button
            type="button"
            className="opsflow-btn-outline self-end"
            onClick={() => {
              setStatus('');
              setSlaState('');
              setAssignedToMe(false);
              setApplied(EMPTY);
            }}
          >
            Clear
          </button>
        </form>
      </FilterBar>

      <div className="opsflow-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b bg-opsflow-surface text-left text-opsflow-text-secondary">
            <tr>
              <th className="p-4 font-medium">Request</th>
              <th className="p-4 font-medium">Client</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Stage</th>
              <th className="p-4 font-medium">Progress</th>
              <th className="p-4 font-medium">SLA</th>
              <th className="p-4 font-medium">Assignee</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-opsflow-border">
            {listQuery.isPending ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-opsflow-text-secondary">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-opsflow-text-secondary">
                  No requests match these filters.
                </td>
              </tr>
            ) : (
              rows.map((req) => (
                <tr key={req.id} className="hover:bg-opsflow-surface/50">
                  <td className="p-4">
                    <Link
                      href={`/service-requests/${req.id}`}
                      className="font-medium text-opsflow-sidebar-accent hover:underline"
                    >
                      {req.title}
                    </Link>
                    <div className="text-xs text-opsflow-text-muted">
                      {req.serviceName}
                    </div>
                  </td>
                  <td className="p-4 text-opsflow-text-secondary">{req.clientName}</td>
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
                  <td className="p-4 text-opsflow-text-secondary">
                    {req.assignedStaffName ?? 'Unassigned'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
