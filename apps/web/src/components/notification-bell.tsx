'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, apiFetchPaginated } from '@/lib/api';

export function NotificationBell({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const listQuery = useQuery({
    queryKey: ['notifications'],
    enabled,
    queryFn: () =>
      apiFetchPaginated<NotificationDto>(
        `${API_PATHS.notifications}?page=1&pageSize=20`,
      ),
    refetchInterval: open ? 15_000 : false,
  });

  const markMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<NotificationDto>(API_PATHS.notificationRead(id), {
        method: 'PATCH',
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  if (!enabled) return null;

  const items = listQuery.data?.data ?? [];
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{ cursor: 'pointer' }}
        aria-label="Notifications"
      >
        Notifications{unread > 0 ? ` (${unread})` : ''}
      </button>
      {open ? (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '2rem',
            width: 320,
            maxHeight: 360,
            overflow: 'auto',
            background: '#fff',
            border: '1px solid #ddd',
            padding: '0.75rem',
            zIndex: 20,
            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
          }}
        >
          {listQuery.isLoading ? <p>Loading…</p> : null}
          {items.length === 0 && !listQuery.isLoading ? (
            <p style={{ margin: 0, opacity: 0.7 }}>No notifications</p>
          ) : null}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {items.map((n) => (
              <li
                key={n.id}
                style={{
                  borderBottom: '1px solid #eee',
                  padding: '0.6rem 0',
                  opacity: n.isRead ? 0.65 : 1,
                }}
              >
                <div style={{ fontSize: '0.95rem' }}>{n.message}</div>
                <div
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    marginTop: 6,
                    fontSize: '0.85rem',
                  }}
                >
                  {n.linkedEntityType === 'WorkflowInstance' &&
                  n.linkedEntityId ? (
                    <Link href={`/workflows/instances/${n.linkedEntityId}`}>
                      Open workflow
                    </Link>
                  ) : null}
                  {!n.isRead ? (
                    <button
                      type="button"
                      style={{ cursor: 'pointer' }}
                      onClick={() => markMutation.mutate(n.id)}
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
