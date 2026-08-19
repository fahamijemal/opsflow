'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CommentDto,
  LinkedEntityType,
  PaginatedMeta,
  PresenceViewerDto,
} from '@opsflow/shared';
import { API_PATHS, SOCKET_EVENTS } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { connectRealtime, releaseRealtimeRef } from '@/lib/realtime';
import { PresenceIndicator } from '@/components/presence-indicator';

type CommentThreadProps = {
  entityType: LinkedEntityType;
  entityId: string;
  canRead: boolean;
  canWrite: boolean;
  enabled: boolean;
  currentUserId?: string;
  /** Hide the section title when embedded in a parent card (e.g. workflow detail). */
  hideTitle?: boolean;
  className?: string;
};

type CommentsCache = { data: CommentDto[]; meta: PaginatedMeta };

type PresenceSyncPayload = {
  entityType: string;
  entityId: string;
  viewers: PresenceViewerDto[];
};

type PresenceChangePayload = {
  userId: string;
  displayName: string;
  entityType: string;
  entityId: string;
};

function commentsQueryKey(entityType: LinkedEntityType, entityId: string) {
  return ['comments', entityType, entityId] as const;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function CommentThread({
  entityType,
  entityId,
  canRead,
  canWrite,
  enabled,
  currentUserId,
  hideTitle = false,
  className = '',
}: CommentThreadProps) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [viewers, setViewers] = useState<PresenceViewerDto[]>([]);
  const active = enabled && canRead && !!entityId;

  const listQuery = useQuery({
    queryKey: commentsQueryKey(entityType, entityId),
    enabled: active,
    queryFn: () =>
      apiFetchPaginated<CommentDto>(
        `${API_PATHS.commentsForEntity(entityType, entityId)}&pageSize=100`,
      ),
  });

  useEffect(() => {
    if (!active) return;

    const socket = connectRealtime();

    const appendComment = (comment: CommentDto) => {
      if (
        comment.linkedEntityType !== entityType ||
        comment.linkedEntityId !== entityId
      ) {
        return;
      }
      queryClient.setQueryData<CommentsCache>(
        commentsQueryKey(entityType, entityId),
        (prev) => {
          if (!prev) return prev;
          if (prev.data.some((c) => c.id === comment.id)) return prev;
          return {
            data: [...prev.data, comment],
            meta: { ...prev.meta, total: prev.meta.total + 1 },
          };
        },
      );
    };

    const joinRoom = () => {
      socket.emit(SOCKET_EVENTS.presenceJoin, { entityType, entityId });
    };

    const onPresenceSync = (payload: PresenceSyncPayload) => {
      if (payload.entityType !== entityType || payload.entityId !== entityId) {
        return;
      }
      setViewers(payload.viewers);
    };

    const onPresenceJoin = (payload: PresenceChangePayload) => {
      if (payload.entityType !== entityType || payload.entityId !== entityId) {
        return;
      }
      setViewers((prev) => {
        if (prev.some((v) => v.userId === payload.userId)) return prev;
        return [
          ...prev,
          { userId: payload.userId, displayName: payload.displayName },
        ];
      });
    };

    const onPresenceLeave = (payload: PresenceChangePayload) => {
      if (payload.entityType !== entityType || payload.entityId !== entityId) {
        return;
      }
      setViewers((prev) => prev.filter((v) => v.userId !== payload.userId));
    };

    socket.on('connect', joinRoom);
    socket.on(SOCKET_EVENTS.commentNew, appendComment);
    socket.on(SOCKET_EVENTS.presenceSync, onPresenceSync);
    socket.on(SOCKET_EVENTS.presenceJoin, onPresenceJoin);
    socket.on(SOCKET_EVENTS.presenceLeave, onPresenceLeave);
    if (socket.connected) joinRoom();

    return () => {
      socket.emit(SOCKET_EVENTS.presenceLeave, { entityType, entityId });
      socket.off('connect', joinRoom);
      socket.off(SOCKET_EVENTS.commentNew, appendComment);
      socket.off(SOCKET_EVENTS.presenceSync, onPresenceSync);
      socket.off(SOCKET_EVENTS.presenceJoin, onPresenceJoin);
      socket.off(SOCKET_EVENTS.presenceLeave, onPresenceLeave);
      setViewers([]);
      releaseRealtimeRef();
    };
  }, [active, entityType, entityId, queryClient]);

  const createMutation = useMutation({
    mutationFn: (text: string) =>
      apiFetch<CommentDto>(API_PATHS.comments, {
        method: 'POST',
        body: JSON.stringify({ entityType, entityId, body: text }),
      }),
    onSuccess: (created) => {
      setBody('');
      setFormError(null);
      queryClient.setQueryData<CommentsCache>(
        commentsQueryKey(entityType, entityId),
        (prev) => {
          if (!prev) return prev;
          if (prev.data.some((c) => c.id === created.id)) return prev;
          return {
            data: [...prev.data, created],
            meta: { ...prev.meta, total: prev.meta.total + 1 },
          };
        },
      );
    },
    onError: (err: unknown) => {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to post comment',
      );
    },
  });

  if (!canRead) return null;

  const comments = listQuery.data?.data ?? [];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) {
      setFormError('Comment cannot be empty');
      return;
    }
    createMutation.mutate(text);
  };

  return (
    <section className={className || (hideTitle ? undefined : 'mt-8')}>
      {!hideTitle ? (
        <h2 className="mb-3 text-base font-semibold text-opsflow-text-primary">
          Comments
        </h2>
      ) : null}
      <PresenceIndicator viewers={viewers} currentUserId={currentUserId} />
      {listQuery.isLoading ? (
        <p className="text-sm text-opsflow-text-secondary">Loading comments…</p>
      ) : null}
      {listQuery.isError ? (
        <p role="alert" className="text-sm text-opsflow-danger">
          Failed to load comments.
        </p>
      ) : null}
      {comments.length === 0 && !listQuery.isLoading ? (
        <p className="mb-4 text-sm text-opsflow-text-muted">No comments yet.</p>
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
      {canWrite ? (
        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            <span className="sr-only">Add a comment</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              maxLength={5000}
              placeholder="Add a comment…"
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
              {createMutation.isPending ? 'Posting…' : 'Post'}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
