'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  DocumentDto,
  ServiceRequestDto,
  ServiceRequestStatus,
  WorkflowInstanceDto,
} from '@opsflow/shared';
import {
  API_PATHS,
  SERVICE_REQUEST_STATUSES,
} from '@opsflow/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StageStepper } from '@/components/ui/StageStepper';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { RequestCommentThread } from '@/components/service-requests/request-comment-thread';
import { documentsUploadHref } from '@/app/(dashboard)/documents/document-link';

/** DS-REQUEST-DETAIL — staff view (service-004). */
export default function ServiceRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const perms = meQuery.data?.permissions ?? [];
  const canRead = perms.includes('service-requests:read');
  const canWrite = perms.includes('service-requests:write');
  const canComment = perms.includes('service-requests:comment');
  const canReadWorkflows = perms.includes('workflows:read');
  const canReadDocuments = perms.includes('documents:read');

  const requestQuery = useQuery({
    queryKey: ['service-requests', id],
    enabled: canRead && !!id,
    queryFn: () => apiFetch<ServiceRequestDto>(API_PATHS.serviceRequest(id)),
  });

  const request = requestQuery.data;
  const workflowInstanceId = request?.workflowInstanceId ?? null;

  const workflowQuery = useQuery({
    queryKey: ['workflow-instances', workflowInstanceId],
    enabled: canReadWorkflows && !!workflowInstanceId,
    queryFn: () =>
      apiFetch<WorkflowInstanceDto>(
        API_PATHS.workflowInstance(workflowInstanceId as string),
      ),
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { entity: 'ServiceRequest', id }],
    enabled: canReadDocuments && !!id,
    queryFn: () => {
      const q = new URLSearchParams({
        page: '1',
        pageSize: '50',
        linkedEntityType: 'ServiceRequest',
        linkedEntityId: id,
      });
      return apiFetchPaginated<DocumentDto>(`${API_PATHS.documents}?${q.toString()}`);
    },
  });

  const patchMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch<ServiceRequestDto>(API_PATHS.serviceRequest(id), {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['service-requests'] });
    },
    onError: (err: unknown) => {
      setActionError(err instanceof ApiError ? err.message : 'Update failed');
    },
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
        <Link
          href="/service-requests"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back to queue
        </Link>
      </div>
    );
  }

  const docs = documentsQuery.data?.data ?? [];
  const workflow = workflowQuery.data;

  function onStatusSubmit(e: FormEvent) {
    e.preventDefault();
    if (!status) return;
    patchMutation.mutate({ status });
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Service requests', href: '/service-requests' },
          { label: request?.title ?? 'Detail' },
        ]}
      />

      {requestQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading…</p>
      ) : null}
      {requestQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load request.
        </p>
      ) : null}

      {request ? (
        <>
          <PageHeader
            title={request.title}
            subtitle={`${request.serviceName} · ${request.clientName}`}
            actions={
              <>
                <StatusBadge status={request.status} />
                <SlaBadge slaState={request.slaState} />
                {workflowInstanceId ? (
                  <Link
                    href={`/workflows/instances/${workflowInstanceId}`}
                    className="opsflow-btn-outline"
                  >
                    View workflow
                  </Link>
                ) : null}
              </>
            }
          />

          {workflow ? (
            <StageStepper
              stages={workflow.stages}
              currentStageKey={workflow.currentStage}
              status={workflow.status}
              slaState={workflow.slaState}
              currentStageDueAt={workflow.currentStageDueAt}
            />
          ) : null}

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="opsflow-card lg:col-span-2">
              <h2 className="mb-3 text-base font-semibold">Request details</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-opsflow-text-muted">
                    Status
                  </dt>
                  <dd className="m-0 mt-1">
                    <StatusBadge status={request.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-opsflow-text-muted">
                    Progress
                  </dt>
                  <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                    {request.progressPercent}%
                    {request.currentStageName
                      ? ` · ${request.currentStageName}`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-opsflow-text-muted">
                    SLA
                  </dt>
                  <dd className="m-0 mt-1">
                    <SlaBadge slaState={request.slaState} />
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
                    Assignee
                  </dt>
                  <dd className="m-0 mt-1 text-sm text-opsflow-text-primary">
                    {request.assignedStaffName ?? 'Unassigned'}
                  </dd>
                </div>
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
              {request.description ? (
                <p className="mt-4 whitespace-pre-wrap text-sm text-opsflow-text-secondary">
                  {request.description}
                </p>
              ) : null}
            </section>

            {canWrite ? (
              <section className="opsflow-card">
                <h2 className="mb-3 text-base font-semibold">Staff actions</h2>
                {actionError ? (
                  <p role="alert" className="mb-3 text-sm text-opsflow-danger">
                    {actionError}
                  </p>
                ) : null}

                <button
                  type="button"
                  className="opsflow-btn-outline mb-4 w-full"
                  disabled={
                    patchMutation.isPending ||
                    request.assignedStaffUserId === meQuery.data?.id
                  }
                  onClick={() =>
                    patchMutation.mutate({ assignedStaffUserId: meQuery.data?.id })
                  }
                >
                  {request.assignedStaffUserId === meQuery.data?.id
                    ? 'Assigned to you'
                    : 'Assign to me'}
                </button>

                <form onSubmit={onStatusSubmit} className="grid gap-3">
                  <label className="grid gap-1 text-sm font-medium">
                    Status
                    <select
                      className="opsflow-input"
                      value={status || request.status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {SERVICE_REQUEST_STATUSES.map((s: ServiceRequestStatus) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    className="opsflow-btn-primary"
                    disabled={patchMutation.isPending}
                  >
                    {patchMutation.isPending ? 'Saving…' : 'Update status'}
                  </button>
                </form>
              </section>
            ) : null}
          </div>

          <section className="opsflow-card mt-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="m-0 text-base font-semibold">Documents</h2>
              {canReadDocuments ? (
                <Link
                  href={documentsUploadHref({
                    linkedEntityType: 'ServiceRequest',
                    linkedEntityId: id,
                  })}
                  className="opsflow-btn-outline text-xs"
                >
                  Upload document
                </Link>
              ) : null}
            </div>
            {docs.length === 0 ? (
              <p className="text-sm text-opsflow-text-muted">
                No documents linked to this request yet.
              </p>
            ) : (
              <ul className="m-0 list-none space-y-0 p-0">
                {docs.map((doc) => (
                  <li
                    key={doc.id}
                    className="border-b border-opsflow-border py-2 last:border-0"
                  >
                    <Link
                      href={`/documents/${doc.id}`}
                      className="text-sm font-medium text-opsflow-sidebar-accent hover:underline"
                    >
                      {doc.title}
                    </Link>
                    <span className="ml-2 text-xs text-opsflow-text-muted">
                      {doc.category} · v{doc.version}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="opsflow-card mt-6">
            <RequestCommentThread
              serviceRequestId={id}
              canComment={canComment || canWrite}
              enabled={!!request}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}
