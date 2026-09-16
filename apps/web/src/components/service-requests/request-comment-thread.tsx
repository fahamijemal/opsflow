'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RequestCommentDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

type Props = {
  serviceRequestId: string;
  canComment: boolean;
  enabled: boolean;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

/** service-006 — client-visible request message thread. */
export function RequestCommentThread({
  serviceRequestId,
  canComment,
  enabled,
}: Props) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const queryKey = ['service-request-comments', serviceRequestId] as const;

  const listQuery = useQuery({
    queryKey,
    enabled,
    queryFn: () =>
      apiFetch<RequestCommentDto[]>(
        API_PATHS.serviceRequestComments(serviceRequestId),
      ),
  });

  const createMutation = useMutation({
    mutationFn: (text: string) =>
      apiFetch<RequestCommentDto>(
        API_PATHS.serviceRequestComments(serviceRequestId),
        { method: 'POST', body: JSON.stringify({ body: text }) },
      ),
    onSuccess: async () => {
      setBody('');
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: unknown) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to post comment',
      );
    },
  });

  const comments = listQuery.data ?? [];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) {
      setFormError('Comment cannot be empty');
      return;
    }
    createMutation.mutate(text);
  }

  return (
    <section>
      <h2 className="mb-3 text-base font-semibold text-opsflow-text-primary">
        Messages
      </h2>
      {listQuery.isLoading ? (
        <p className="text-sm text-opsflow-text-secondary">Loading messages…</p>
      ) : null}
      {comments.length === 0 && !listQuery.isLoading ? (
        <p className="mb-4 text-sm text-opsflow-text-muted">
          No messages yet. Start the conversation with your delivery team.
        </p>
      ) : (
        <ul className="mb-4 list-none space-y-0 p-0">
          {comments.map((c) => (
            <li
              key={c.id}
              className="flex gap-3 border-b border-opsflow-border py-3 last:border-0"
            >
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-opsflow-sidebar-bg text-xs font-semibold text-opsflow-sidebar-accent"
              >
                {initials(c.authorName)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium text-opsflow-text-primary">
                    {c.authorName}
                  </span>
                  <span className="text-xs text-opsflow-text-muted">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 whitespace-pre-wrap text-sm text-opsflow-text-secondary">
                  {c.body}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {canComment ? (
        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            <span className="sr-only">Add a message</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              maxLength={5000}
              placeholder="Write a message…"
              className="opsflow-input"
            />
          </label>
          {formError ? (
            <p role="alert" className="m-0 text-sm text-opsflow-danger">
              {formError}
            </p>
          ) : null}
          <div>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="opsflow-btn-primary"
            >
              {createMutation.isPending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
