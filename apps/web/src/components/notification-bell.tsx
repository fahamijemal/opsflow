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
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-8 w-8 items-center justify-center rounded-full border border-opsflow-border text-opsflow-text-secondary hover:bg-opsflow-page-bg"
        aria-label="Notifications"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-opsflow-danger" />
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-10 z-20 max-h-96 w-80 overflow-auto rounded-card border border-opsflow-border bg-opsflow-surface p-3 shadow-lg">
          {listQuery.isLoading ? (
            <p className="text-sm text-opsflow-text-secondary">Loading…</p>
          ) : null}
          {items.length === 0 && !listQuery.isLoading ? (
            <p className="m-0 text-sm text-opsflow-text-muted">No notifications</p>
          ) : null}
          <ul className="m-0 list-none p-0">
            {items.map((n) => (
              <li
                key={n.id}
                className={`border-b border-opsflow-border py-2.5 last:border-0 ${
                  n.isRead ? 'opacity-65' : ''
                }`}
              >
                <div className="text-sm text-opsflow-text-primary">{n.message}</div>
                <div className="mt-1.5 flex gap-3 text-xs">
                  {n.linkedEntityType === 'WorkflowInstance' &&
                  n.linkedEntityId ? (
                    <Link
                      href={`/workflows/instances/${n.linkedEntityId}`}
                      className="text-opsflow-sidebar-accent hover:underline"
                      onClick={() => setOpen(false)}
                    >
                      Open workflow
                    </Link>
                  ) : null}
                  {!n.isRead ? (
                    <button
                      type="button"
                      className="cursor-pointer text-opsflow-text-secondary hover:text-opsflow-text-primary"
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
