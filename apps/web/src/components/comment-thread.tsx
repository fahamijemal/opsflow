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

export function CommentThread({
  entityType,
  entityId,
  canRead,
  canWrite,
  enabled,
  currentUserId,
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
    <section style={{ marginTop: '2rem' }}>
      <h2 style={{ fontSize: '1.2rem' }}>Comments</h2>
      <PresenceIndicator viewers={viewers} currentUserId={currentUserId} />
      {listQuery.isLoading ? <p>Loading comments…</p> : null}
      {listQuery.isError ? (
        <p role="alert" style={{ color: '#8b1e1e' }}>
          Failed to load comments.
        </p>
      ) : null}
      {comments.length === 0 && !listQuery.isLoading ? (
        <p style={{ opacity: 0.8 }}>No comments yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem' }}>
          {comments.map((c) => (
            <li
              key={c.id}
              style={{ borderBottom: '1px solid #eee', padding: '0.85rem 0' }}
            >
              <div style={{ fontWeight: 600 }}>{c.authorName}</div>
              <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{c.body}</div>
              <div style={{ opacity: 0.7, marginTop: 4, fontSize: '0.9rem' }}>
                {new Date(c.createdAt).toLocaleString()}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form
          onSubmit={onSubmit}
          style={{ display: 'grid', gap: '0.75rem', maxWidth: 560 }}
        >
          <label>
            Add comment
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              maxLength={5000}
              style={{ display: 'block', width: '100%', marginTop: 4 }}
            />
          </label>
          {formError ? (
            <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={createMutation.isPending}
            style={{ width: 'fit-content', cursor: 'pointer' }}
          >
            {createMutation.isPending ? 'Posting…' : 'Post comment'}
          </button>
        </form>
      ) : null}
    </section>
  );
}
