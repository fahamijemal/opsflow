'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuthUserDto, ServiceRequestDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { RequestCommentThread } from '@/components/service-requests/request-comment-thread';

/** DS-REQUEST-DETAIL — portal view (service-004). */
export default function PortalServiceRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const perms = meQuery.data?.permissions ?? [];
  const canRead = perms.includes('service-requests:read');
  const canComment = perms.includes('service-requests:comment');

  const requestQuery = useQuery({
    queryKey: ['service-requests', id],
    enabled: canRead && !!id,
    queryFn: () => apiFetch<ServiceRequestDto>(API_PATHS.serviceRequest(id)),
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Service request" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view this request.
        </p>
      </div>
    );
  }

  const request = requestQuery.data;

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'My Services', href: '/portal/my-services' },
          { label: request?.title ?? 'Detail' },
        ]}
      />

      {requestQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Request not found.
        </p>
      ) : null}

      {request ? (
        <>
          <PageHeader
            title={request.title}
            subtitle={request.serviceName}
            actions={
              <>
                <StatusBadge status={request.status} />
                <SlaBadge slaState={request.slaState} />
              </>
            }
          />

          <section className="opsflow-card mb-6">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium text-opsflow-text-primary">
                Progress
              </span>
              <span className="text-opsflow-text-secondary">
                {request.progressPercent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-opsflow-surface">
              <div
                className="h-full rounded-full bg-opsflow-sidebar-accent transition-all"
                style={{ width: `${request.progressPercent}%` }}
              />
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium text-opsflow-text-muted">
                  Current stage
                </dt>
                <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                  {request.currentStageName ?? 'Not started'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-opsflow-text-muted">
                  Next stage
                </dt>
                <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                  {request.nextStageName ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-opsflow-text-muted">
                  Delivery contact
                </dt>
                <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                  {request.assignedStaffName ?? 'To be assigned'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="opsflow-card mb-6">
            <h2 className="mb-3 text-base font-semibold">Your request</h2>
            {request.description ? (
              <p className="m-0 whitespace-pre-wrap text-sm text-opsflow-text-secondary">
                {request.description}
              </p>
            ) : (
              <p className="m-0 text-sm text-opsflow-text-muted">
                No description provided.
              </p>
            )}
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-opsflow-text-muted">
                  Budget note
                </dt>
                <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                  {request.budgetNote ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-opsflow-text-muted">
                  Expected timeline
                </dt>
                <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                  {request.expectedTimelineNote ?? '—'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="opsflow-card">
            <RequestCommentThread
              serviceRequestId={id}
              canComment={canComment}
              enabled={!!request}
            />
          </section>

          <div className="mt-6">
            <Link
              href="/portal/my-services"
              className="text-sm text-opsflow-sidebar-accent hover:underline"
            >
              ← Back to My Services
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
