'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, WorkflowInstanceDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { CommentThread } from '@/components/comment-thread';

export default function WorkflowInstancePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  const [rejectStage, setRejectStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  useEffect(() => {
    if (hasToken === false) router.replace('/login');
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

  const canRead = meQuery.data?.permissions.includes('workflows:read') ?? false;
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;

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
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances', id] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Reject failed');
    },
  });

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p role="alert">No permission.</p>
        <Link href="/workflows">Back</Link>
      </main>
    );
  }

  const inst = instanceQuery.data;
  const stageIdx =
    inst?.stages.findIndex((s) => s.key === inst.currentStage) ?? -1;
  const priorStages =
    inst && stageIdx > 0 ? inst.stages.slice(0, stageIdx) : [];

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
      <p>
        <Link href="/workflows">← Workflows</Link>
      </p>
      {instanceQuery.isLoading ? <p>Loading…</p> : null}
      {instanceQuery.isError ? (
        <p role="alert">Failed to load instance.</p>
      ) : null}
      {inst ? (
        <>
          <h1 style={{ fontSize: '1.75rem' }}>{inst.templateName}</h1>
          <p style={{ opacity: 0.85 }}>
            {inst.status} · current stage <strong>{inst.currentStage}</strong> ·{' '}
            {inst.linkedEntityType} {inst.linkedEntityId}
          </p>

          {error ? (
            <p role="alert" style={{ color: '#8b1e1e' }}>
              {error}
            </p>
          ) : null}

          {inst.status === 'InProgress' ? (
            <section style={{ marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem' }}>Actions</h2>
              <label style={{ display: 'block', marginBottom: '0.75rem' }}>
                Comment
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={2}
                  style={{ display: 'block', width: '100%', marginTop: 4 }}
                />
              </label>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={advanceMutation.isPending}
                  onClick={() => advanceMutation.mutate()}
                >
                  Advance stage
                </button>
              </div>
              {priorStages.length > 0 ? (
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    rejectMutation.mutate();
                  }}
                  style={{
                    marginTop: '1rem',
                    display: 'flex',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    alignItems: 'end',
                  }}
                >
                  <label>
                    Reject to
                    <select
                      value={rejectStage}
                      onChange={(e) => setRejectStage(e.target.value)}
                      required
                      style={{ display: 'block', marginTop: 4 }}
                    >
                      <option value="">Select prior stage…</option>
                      {priorStages.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.name} ({s.key})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="submit" disabled={rejectMutation.isPending}>
                    Reject
                  </button>
                </form>
              ) : null}
            </section>
          ) : null}

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.2rem' }}>Stages</h2>
            <ol>
              {inst.stages.map((s) => (
                <li key={s.key}>
                  {s.name} ({s.key}) — {s.assigneeType}{' '}
                  {s.assigneeRole ?? s.assigneeUserId}
                  {s.key === inst.currentStage ? ' ← current' : ''}
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 style={{ fontSize: '1.2rem' }}>Audit trail</h2>
            {(inst.transitions ?? []).length === 0 ? (
              <p>No transitions yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {(inst.transitions ?? []).map((t) => (
                  <li
                    key={t.id}
                    style={{
                      borderBottom: '1px solid #eee',
                      padding: '0.75rem 0',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {t.action}: {t.fromStage ?? '∅'} → {t.toStage} ·{' '}
                      {t.actorName}
                    </div>
                    {t.comment ? <div>{t.comment}</div> : null}
                    <div style={{ opacity: 0.7 }}>
                      {new Date(t.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <CommentThread
            entityType="WorkflowInstance"
            entityId={id}
            canRead={canReadComments}
            canWrite={canWriteComments}
            enabled={!!inst}
            currentUserId={meQuery.data?.id}
          />
        </>
      ) : null}
    </main>
  );
}
