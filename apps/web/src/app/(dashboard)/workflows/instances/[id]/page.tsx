'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, WorkflowInstanceDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { SlaBadge } from '@/components/ui/SlaBadge';
import { StageStepper } from '@/components/ui/StageStepper';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function WorkflowInstancePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const queryClient = useQueryClient();
  const [comment, setComment] = useState('');
  const [rejectStage, setRejectStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [showReassign, setShowReassign] = useState(false);
  const [reassignUserId, setReassignUserId] = useState('');
  const [reassignRole, setReassignRole] = useState('');

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead = meQuery.data?.permissions.includes('workflows:read') ?? false;
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;
  const canManage =
    meQuery.data?.roleCode === 'admin' || meQuery.data?.roleCode === 'manager';

  const instanceQuery = useQuery({
    queryKey: ['workflow-instances', id],
    enabled: canRead && !!id,
    queryFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstance(id)),
  });

  const advanceMutation = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstanceAdvance(id), {
        method: 'POST',
        body: JSON.stringify({ comment: comment.trim() || null }),
      }),
    onSuccess: async () => {
      setComment('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances', id] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Advance failed');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstanceReject(id), {
        method: 'POST',
        body: JSON.stringify({
          toStageKey: rejectStage,
          comment: comment.trim() || null,
        }),
      }),
    onSuccess: async () => {
      setComment('');
      setError(null);
      setShowReject(false);
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances', id] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Reject failed');
    },
  });

  const reassignMutation = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstanceReassign(id), {
        method: 'POST',
        body: JSON.stringify(
          reassignUserId.trim()
            ? { assigneeUserId: reassignUserId.trim() }
            : { assigneeRole: reassignRole },
        ),
      }),
    onSuccess: async () => {
      setReassignUserId('');
      setReassignRole('');
      setShowReassign(false);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances', id] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Reassign failed');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstanceCancel(id), {
        method: 'POST',
        body: JSON.stringify({ comment: comment.trim() || null }),
      }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances', id] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Cancel failed');
    },
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Workflow" />
        <p role="alert" className="text-opsflow-danger">
          No permission.
        </p>
        <Link
          href="/workflows"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back
        </Link>
      </div>
    );
  }

  const inst = instanceQuery.data;
  const stageIdx =
    inst?.stages.findIndex((s) => s.key === inst.currentStage) ?? -1;
  const priorStages =
    inst && stageIdx > 0 ? inst.stages.slice(0, stageIdx) : [];
  const currentStage = stageIdx >= 0 ? inst!.stages[stageIdx]! : null;
  const commentMissing = !!currentStage?.commentRequired && !comment.trim();

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Workflows', href: '/workflows' },
          { label: inst?.templateName ?? 'Instance' },
        ]}
      />

      {instanceQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading…</p>
      ) : null}
      {instanceQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load instance.
        </p>
      ) : null}

      {inst ? (
        <>
          <PageHeader
            title={inst.templateName}
            subtitle={`${inst.linkedEntityType} · Created ${new Date(inst.createdAt).toLocaleDateString()}`}
            actions={
              inst.status === 'InProgress' ? (
                <div className="flex flex-wrap gap-2">
                  {priorStages.length > 0 ? (
                    <button
                      type="button"
                      className="opsflow-btn-danger-outline"
                      onClick={() => setShowReject((v) => !v)}
                    >
                      Reject
                    </button>
                  ) : null}
                  {canManage ? (
                    <>
                      <button
                        type="button"
                        className="opsflow-btn-outline"
                        onClick={() => setShowReassign((v) => !v)}
                      >
                        Reassign
                      </button>
                      <button
                        type="button"
                        className="opsflow-btn-danger-outline"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate()}
                      >
                        {cancelMutation.isPending ? 'Cancelling…' : 'Cancel'}
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className="opsflow-btn-advance"
                    disabled={advanceMutation.isPending || commentMissing}
                    onClick={() => advanceMutation.mutate()}
                  >
                    {advanceMutation.isPending ? 'Advancing…' : 'Advance Stage'}
                  </button>
                </div>
              ) : null
            }
          />

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <StatusBadge status={inst.status} />
            <span className="text-sm text-opsflow-text-secondary">
              Current stage:{' '}
              <strong>{inst.currentStageName ?? inst.currentStage}</strong>
            </span>
            {inst.slaState ? <SlaBadge slaState={inst.slaState} /> : null}
            {inst.currentStageDueAt ? (
              <span className="text-xs text-opsflow-text-muted">
                Due {new Date(inst.currentStageDueAt).toLocaleDateString()}
              </span>
            ) : null}
            <span className="text-xs text-opsflow-text-muted">
              Progress {inst.progressPercent ?? 0}%
            </span>
          </div>

          {showReassign && canManage ? (
            <section className="opsflow-card mb-6">
              <h2 className="mb-3 text-base font-semibold">
                Reassign current stage
              </h2>
              <div className="grid max-w-xl gap-3">
                <label className="grid gap-1 text-sm font-medium">
                  Assignee user id
                  <input
                    className="opsflow-input"
                    value={reassignUserId}
                    onChange={(e) => setReassignUserId(e.target.value)}
                    placeholder="UUID of user (optional)"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  or role
                  <select
                    className="opsflow-input"
                    value={reassignRole}
                    onChange={(e) => setReassignRole(e.target.value)}
                    disabled={!!reassignUserId.trim()}
                  >
                    <option value="">Select a role…</option>
                    <option value="staff">staff</option>
                    <option value="manager">manager</option>
                    <option value="admin">admin</option>
                    <option value="client">client</option>
                  </select>
                </label>
                <div>
                  <button
                    type="button"
                    className="opsflow-btn-primary"
                    disabled={
                      reassignMutation.isPending ||
                      (!reassignUserId.trim() && !reassignRole)
                    }
                    onClick={() => reassignMutation.mutate()}
                  >
                    {reassignMutation.isPending ? 'Saving…' : 'Reassign'}
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          <StageStepper
            stages={inst.stages}
            currentStageKey={inst.currentStage}
            status={inst.status}
            slaState={inst.slaState}
            currentStageDueAt={inst.currentStageDueAt}
          />

          {error ? (
            <p role="alert" className="mb-4 text-sm text-opsflow-danger">
              {error}
            </p>
          ) : null}

          {inst.status === 'InProgress' ? (
            <section className="opsflow-card mb-6">
              <h2 className="mb-3 text-base font-semibold">Stage comment</h2>
              <label className="grid gap-1 text-sm font-medium">
                {currentStage?.commentRequired
                  ? 'Comment required for this stage'
                  : 'Optional note for advance / reject'}
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={2}
                  className="opsflow-input"
                  placeholder="Add a comment…"
                />
              </label>
              {commentMissing ? (
                <p className="mt-2 text-sm text-opsflow-warning">
                  Add a comment before advancing — this stage requires one.
                </p>
              ) : null}
              {showReject && priorStages.length > 0 ? (
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    rejectMutation.mutate();
                  }}
                  className="mt-4 flex flex-wrap items-end gap-3"
                >
                  <label className="grid gap-1 text-sm font-medium">
                    Reject to
                    <select
                      value={rejectStage}
                      onChange={(e) => setRejectStage(e.target.value)}
                      required
                      className="opsflow-input"
                    >
                      <option value="">Select prior stage…</option>
                      {priorStages.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.name} ({s.key})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={rejectMutation.isPending}
                    className="opsflow-btn-danger-outline"
                  >
                    {rejectMutation.isPending ? 'Rejecting…' : 'Confirm reject'}
                  </button>
                </form>
              ) : null}
            </section>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="opsflow-card">
              <h2 className="mb-4 text-base font-semibold">Audit Trail</h2>
              {(inst.transitions ?? []).length === 0 ? (
                <p className="text-sm text-opsflow-text-muted">
                  No transitions yet.
                </p>
              ) : (
                <ul className="m-0 list-none space-y-0 p-0">
                  {(inst.transitions ?? []).map((t) => (
                    <li
                      key={t.id}
                      className="border-b border-opsflow-border py-3 last:border-0"
                    >
                      <div className="font-medium text-opsflow-text-primary">
                        {t.action}: {t.fromStage ?? '∅'} → {t.toStage}
                      </div>
                      <div className="mt-0.5 text-sm text-opsflow-text-secondary">
                        {t.actorName}
                      </div>
                      {t.comment ? (
                        <div className="mt-1 text-sm text-opsflow-text-secondary">
                          {t.comment}
                        </div>
                      ) : null}
                      <div className="mt-1 text-xs text-opsflow-text-muted">
                        {new Date(t.createdAt).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="opsflow-card">
              <h2 className="mb-4 text-base font-semibold">Comments</h2>
              <CommentThread
                entityType="WorkflowInstance"
                entityId={id}
                canRead={canReadComments}
                canWrite={canWriteComments}
                enabled={!!inst}
                currentUserId={meQuery.data?.id}
                hideTitle
              />
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
